"""Atomic inventory and stock validation service with negative-stock prevention."""
from datetime import date
from decimal import Decimal
from ..extensions import db
from ..models import ALL_CATEGORIES, COCONUT_CATEGORIES, COPRA_CATEGORIES, Batch, ProductStock, StockMovement


DEFAULT_STOCK_CATALOG = [
    ("green_coconut", "coconut", "Green Coconut", "pieces", None, 500, 22.0, 32.0),
    ("black_coconut", "coconut", "Black Coconut", "pieces", None, 400, 25.0, 36.0),
    ("full_dry_copra", "copra", "Full Dry Copra", "kg", 50.0, 500, 118.0, 138.0),
    ("half_dry_copra", "copra", "Half Dry Copra", "kg", 50.0, 400, 92.0, 110.0),
    ("without_sulphur_copra", "copra", "Without Sulphur Copra", "kg", 50.0, 350, 128.0, 150.0),
]


def ensure_product_stocks_seeded():
    """Ensure the 5 canonical category stock rows exist in the database."""
    existing = {p.category_code for p in ProductStock.query.all()}
    created = False
    for code, div, name, unit, bag_wt, reorder, cost, sell in DEFAULT_STOCK_CATALOG:
        if code not in existing:
            db.session.add(
                ProductStock(
                    category_code=code,
                    division=div,
                    display_name=name,
                    base_unit=unit,
                    current_stock=0,
                    bag_weight_kg=bag_wt,
                    current_bags=0,
                    reorder_level=reorder,
                    avg_cost_price=cost,
                    default_selling_price=sell,
                )
            )
            created = True
    if created:
        db.session.commit()


def validate_category(category_code: str, division: str | None = None):
    if category_code not in ALL_CATEGORIES:
        raise ValueError(f"Invalid product category '{category_code}'")
    if division == "coconut" and category_code not in COCONUT_CATEGORIES:
        raise ValueError(f"Category '{category_code}' does not belong to Coconut business")
    if division == "copra" and category_code not in COPRA_CATEGORIES:
        raise ValueError(f"Category '{category_code}' does not belong to Copra business")


def apply_stock_purchase(
    category_code: str,
    qty: float,
    unit_cost: float,
    bags_delta: int = 0,
    movement_date: date | None = None,
    reference_type: str | None = None,
    reference_id: int | None = None,
    batch_id: int | None = None,
    notes: str | None = None,
    user_id: int | None = None,
) -> ProductStock:
    """Increase stock and update weighted moving average cost atomically."""
    if qty <= 0:
        raise ValueError("Purchase quantity must be positive")
    stock = (
        ProductStock.query.filter_by(category_code=category_code)
        .with_for_update()
        .first()
    )
    if not stock:
        raise ValueError(f"Stock record missing for {category_code}")

    old_qty = float(stock.current_stock)
    old_cost = float(stock.avg_cost_price)
    new_qty = old_qty + float(qty)

    if new_qty > 0:
        weighted_cost = ((old_qty * old_cost) + (float(qty) * float(unit_cost))) / new_qty
        stock.avg_cost_price = Decimal(f"{weighted_cost:.2f}")

    stock.current_stock = Decimal(f"{new_qty:.3f}")
    if stock.base_unit == "kg" and bags_delta:
        stock.current_bags = max(0, int(stock.current_bags) + int(bags_delta))

    db.session.add(
        StockMovement(
            category_code=category_code,
            division=stock.division,
            movement_type="purchase",
            quantity_delta=Decimal(f"{float(qty):.3f}"),
            balance_after=stock.current_stock,
            unit=stock.base_unit,
            reference_type=reference_type,
            reference_id=reference_id,
            batch_id=batch_id,
            movement_date=movement_date or date.today(),
            notes=notes,
            created_by=user_id,
        )
    )
    return stock


def allocate_batch_for_sale(category_code: str, qty: float, batch_id: int | None = None) -> int | None:
    """
    Deduct sold quantity from an explicit batch (validating remaining_qty) or
    via FIFO across open batches for the category. Returns primary batch_id used.
    """
    if batch_id is not None:
        batch = Batch.query.filter_by(id=int(batch_id)).with_for_update().first()
        if not batch:
            raise ValueError(f"Selected batch #{batch_id} not found")
        if batch.category_code != category_code:
            raise ValueError(f"Batch {batch.batch_code} belongs to {batch.category_code}, not {category_code}")
        rem = float(batch.remaining_qty)
        if rem < float(qty):
            raise ValueError(
                f"Insufficient batch quantity in {batch.batch_code}: available {rem:g} {batch.unit}, requested {float(qty):g} {batch.unit}"
            )
        batch.remaining_qty = Decimal(f"{rem - float(qty):.3f}")
        return batch.id

    # FIFO auto-allocation across open batches (when overall stock exists)
    remaining_to_allocate = float(qty)
    primary_batch_id = None
    open_batches = (
        Batch.query.filter(Batch.category_code == category_code, Batch.remaining_qty > 0)
        .order_by(Batch.created_at.asc(), Batch.id.asc())
        .with_for_update()
        .all()
    )
    for b in open_batches:
        if remaining_to_allocate <= 0:
            break
        b_rem = float(b.remaining_qty)
        take = min(b_rem, remaining_to_allocate)
        b.remaining_qty = Decimal(f"{b_rem - take:.3f}")
        remaining_to_allocate -= take
        if primary_batch_id is None:
            primary_batch_id = b.id
    return primary_batch_id


def apply_stock_sale(
    category_code: str,
    qty: float,
    bags_delta: int = 0,
    movement_date: date | None = None,
    reference_type: str | None = None,
    reference_id: int | None = None,
    batch_id: int | None = None,
    notes: str | None = None,
    user_id: int | None = None,
) -> tuple[ProductStock, float]:
    """
    Validate sufficient stock, prevent negative inventory, deduct stock,
    and return (stock_row, computed_cogs_amount).
    """
    if qty <= 0:
        raise ValueError("Sale quantity must be positive")
    stock = (
        ProductStock.query.filter_by(category_code=category_code)
        .with_for_update()
        .first()
    )
    if not stock:
        raise ValueError(f"Stock record missing for {category_code}")

    old_qty = float(stock.current_stock)
    if old_qty < float(qty):
        raise ValueError(
            f"Insufficient stock for {stock.display_name}: available {old_qty:g} {stock.base_unit}, requested {float(qty):g} {stock.base_unit}"
        )

    new_qty = old_qty - float(qty)
    if new_qty < 0:
        raise ValueError("Negative stock is strictly prohibited")

    avg_cost = float(stock.avg_cost_price)
    cogs = round(float(qty) * avg_cost, 2)

    stock.current_stock = Decimal(f"{new_qty:.3f}")
    if stock.base_unit == "kg" and bags_delta:
        stock.current_bags = max(0, int(stock.current_bags) - int(bags_delta))

    db.session.add(
        StockMovement(
            category_code=category_code,
            division=stock.division,
            movement_type="sale",
            quantity_delta=Decimal(f"{-float(qty):.3f}"),
            balance_after=stock.current_stock,
            unit=stock.base_unit,
            reference_type=reference_type,
            reference_id=reference_id,
            batch_id=batch_id,
            movement_date=movement_date or date.today(),
            notes=notes,
            created_by=user_id,
        )
    )
    return stock, cogs

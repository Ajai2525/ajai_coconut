"""Data extraction and Pandas preprocessing pipeline for CocoSmart AI/ML models."""
import pandas as pd
from ...models import (
    ALL_CATEGORIES,
    COCONUT_CATEGORIES,
    COPRA_CATEGORIES,
    CoconutTransaction,
    CopraTransaction,
    Expense,
    ProductStock,
    StockMovement,
    Trip,
    to_float,
)


def load_price_series_df(category_code: str, tx_type: str = "sale") -> pd.DataFrame:
    """
    Load historical dated price observations for a single category from PostgreSQL.
    Returns DataFrame with columns: ['date', 'price', 'qty', 'tx_type'] sorted chronologically.
    """
    rows = []
    if category_code in COCONUT_CATEGORIES:
        txs = (
            CoconutTransaction.query.filter_by(category_code=category_code, tx_type=tx_type)
            .order_by(CoconutTransaction.tx_date.asc())
            .all()
        )
        for t in txs:
            rows.append({
                "date": pd.Timestamp(t.tx_date),
                "price": to_float(t.unit_price),
                "qty": float(t.quantity_pieces),
                "tx_type": t.tx_type,
            })
    elif category_code in COPRA_CATEGORIES:
        txs = (
            CopraTransaction.query.filter_by(category_code=category_code, tx_type=tx_type)
            .order_by(CopraTransaction.tx_date.asc())
            .all()
        )
        for t in txs:
            rows.append({
                "date": pd.Timestamp(t.tx_date),
                "price": to_float(t.price_per_kg),
                "qty": to_float(t.quantity_kg),
                "tx_type": t.tx_type,
            })

    if not rows:
        return pd.DataFrame(columns=["date", "price", "qty", "tx_type"])

    df = pd.DataFrame(rows)
    df = df[df["price"] > 0].copy()
    if df.empty:
        return df

    # Quantity-weighted daily average price
    df["weighted_val"] = df["price"] * df["qty"].clip(lower=1.0)
    daily = (
        df.groupby("date", as_index=False)
        .agg(weighted_sum=("weighted_val", "sum"), total_qty=("qty", "sum"), tx_count=("price", "count"))
        .sort_values("date")
    )
    daily["price"] = (daily["weighted_sum"] / daily["total_qty"].clip(lower=1.0)).round(2)
    return daily[["date", "price", "total_qty", "tx_count"]].reset_index(drop=True)


def load_daily_sales_df(category_code: str | None = None) -> pd.DataFrame:
    """Load daily sales volume & revenue across categories from PostgreSQL."""
    rows = []
    if category_code is None or category_code in COCONUT_CATEGORIES:
        q = CoconutTransaction.query.filter_by(tx_type="sale")
        if category_code:
            q = q.filter_by(category_code=category_code)
        for t in q.order_by(CoconutTransaction.tx_date.asc()).all():
            rows.append({
                "date": pd.Timestamp(t.tx_date),
                "category_code": t.category_code,
                "division": "coconut",
                "unit": "pieces",
                "qty": float(t.quantity_pieces),
                "revenue": to_float(t.total_amount),
                "unit_price": to_float(t.unit_price),
            })

    if category_code is None or category_code in COPRA_CATEGORIES:
        q = CopraTransaction.query.filter_by(tx_type="sale")
        if category_code:
            q = q.filter_by(category_code=category_code)
        for t in q.order_by(CopraTransaction.tx_date.asc()).all():
            rows.append({
                "date": pd.Timestamp(t.tx_date),
                "category_code": t.category_code,
                "division": "copra",
                "unit": "kg",
                "qty": to_float(t.quantity_kg),
                "revenue": to_float(t.total_amount),
                "unit_price": to_float(t.price_per_kg),
            })

    if not rows:
        return pd.DataFrame(columns=["date", "category_code", "division", "unit", "qty", "revenue", "unit_price"])

    df = pd.DataFrame(rows)
    daily = (
        df.groupby(["date", "category_code", "division", "unit"], as_index=False)
        .agg(qty=("qty", "sum"), revenue=("revenue", "sum"), avg_price=("unit_price", "mean"))
        .sort_values("date")
        .reset_index(drop=True)
    )
    return daily


def load_trips_df() -> pd.DataFrame:
    trips = Trip.query.filter(Trip.delivery_status != "cancelled").order_by(Trip.trip_date.asc()).all()
    if not trips:
        return pd.DataFrame()
    rows = [t.to_dict() for t in trips]
    df = pd.DataFrame(rows)
    df["trip_date"] = pd.to_datetime(df["trip_date"])
    return df


def load_expenses_df() -> pd.DataFrame:
    expenses = Expense.query.order_by(Expense.expense_date.asc()).all()
    if not expenses:
        return pd.DataFrame()
    df = pd.DataFrame([e.to_dict() for e in expenses])
    df["expense_date"] = pd.to_datetime(df["expense_date"])
    return df


def load_stocks_dict() -> dict[str, dict]:
    return {s.category_code: s.to_dict() for s in ProductStock.query.all()}


def load_stock_movements_df(category_code: str | None = None) -> pd.DataFrame:
    q = StockMovement.query
    if category_code:
        q = q.filter_by(category_code=category_code)
    rows = [m.to_dict() for m in q.order_by(StockMovement.movement_date.asc(), StockMovement.id.asc()).all()]
    if not rows:
        return pd.DataFrame()
    df = pd.DataFrame(rows)
    df["movement_date"] = pd.to_datetime(df["movement_date"])
    return df

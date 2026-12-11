"""
Feature 1: AI Market Price Intelligence with verified external price sources,
historical internal trends, and forecasting.

Strictly never invents external market prices: external benchmarks come ONLY
from verified records stored in `external_market_prices` (or live configured
AGMARKNET / Data.gov.in API if AGMARKNET_API_KEY is present in environment).
"""
from datetime import date, datetime
from decimal import Decimal
import os
import requests

from ...extensions import db
from ...models import ALL_CATEGORIES, COCONUT_CATEGORIES, ExternalMarketPrice, to_float
from .price_predictor import predict_category_price


def record_verified_external_price(data: dict, user_id: int | None = None) -> ExternalMarketPrice:
    cat = (data.get("category_code") or "").strip().lower()
    if cat not in ALL_CATEGORIES:
        raise ValueError(f"Invalid category_code '{cat}'")
    market = (data.get("market_name") or "").strip()
    source = (data.get("source_name") or "").strip()
    source_url = (data.get("source_url") or "").strip() or None
    if not market or not source:
        raise ValueError("market_name and source_name are required for verified external market data")

    modal_price = float(data.get("modal_price") or 0)
    if modal_price <= 0:
        raise ValueError("modal_price must be positive")

    min_p = float(data["min_price"]) if data.get("min_price") not in (None, "") else None
    max_p = float(data["max_price"]) if data.get("max_price") not in (None, "") else None
    p_date = (
        datetime.strptime(str(data["price_date"])[:10], "%Y-%m-%d").date()
        if data.get("price_date")
        else date.today()
    )
    unit = "INR/piece" if cat in COCONUT_CATEGORIES else "INR/kg"

    row = ExternalMarketPrice(
        category_code=cat,
        price_date=p_date,
        market_name=market,
        source_name=source,
        source_url=source_url,
        modal_price=Decimal(f"{modal_price:.2f}"),
        min_price=Decimal(f"{min_p:.2f}") if min_p is not None else None,
        max_price=Decimal(f"{max_p:.2f}") if max_p is not None else None,
        unit=unit,
        verified_by=user_id,
    )
    db.session.add(row)
    return row


def try_fetch_agmarknet_verified(commodity: str = "Coconut", limit: int = 10) -> dict:
    """
    Optional live fetch from Government of India Open Data (AGMARKNET / data.gov.in)
    ONLY when AGMARKNET_API_KEY is configured. Never fabricates data if unconfigured.
    """
    api_key = os.getenv("AGMARKNET_API_KEY", "").strip()
    resource_id = os.getenv("AGMARKNET_RESOURCE_ID", "9ef84268-d588-465a-a308-a864a43d0070").strip()
    if not api_key:
        return {
            "status": "not_configured",
            "message": "AGMARKNET_API_KEY is not configured. Add verified mandi records manually or configure AGMARKNET_API_KEY in .env.",
            "records": [],
        }
    try:
        resp = requests.get(
            f"https://api.data.gov.in/resource/{resource_id}",
            params={
                "api-key": api_key,
                "format": "json",
                "limit": limit,
                "filters[commodity]": commodity,
            },
            timeout=10,
        )
        resp.raise_for_status()
        records = resp.json().get("records", [])
        return {"status": "fetched", "count": len(records), "records": records}
    except Exception as e:
        return {"status": "error", "message": f"External API fetch failed: {str(e)}", "records": []}


def get_market_price_intelligence(horizon_days: int = 14) -> dict:
    external_rows = ExternalMarketPrice.query.order_by(ExternalMarketPrice.price_date.desc(), ExternalMarketPrice.id.desc()).all()
    ext_by_cat = {}
    for r in external_rows:
        ext_by_cat.setdefault(r.category_code, []).append(r.to_dict())

    categories_intel = []
    for code, name in ALL_CATEGORIES.items():
        sale_pred = predict_category_price(code, price_type="sale", horizon_days=horizon_days)
        pur_pred = predict_category_price(code, price_type="purchase", horizon_days=horizon_days)
        ext_list = ext_by_cat.get(code, [])
        latest_ext = ext_list[0] if ext_list else None
        latest_internal_sale = sale_pred.get("latest_actual_price")

        spread_vs_market = None
        market_position = "no_external_benchmark"
        if latest_ext and latest_internal_sale is not None and latest_ext["modal_price"] > 0:
            diff = round(latest_internal_sale - latest_ext["modal_price"], 2)
            pct = round((diff / latest_ext["modal_price"]) * 100.0, 2)
            spread_vs_market = {"diff_inr": diff, "diff_percent": pct}
            market_position = "above_market" if pct > 2.0 else ("below_market" if pct < -2.0 else "at_market_parity")

        categories_intel.append({
            "category_code": code,
            "category_name": name,
            "unit": sale_pred["unit"],
            "internal_sale_forecast": sale_pred,
            "internal_purchase_trend": {
                "status": pur_pred["status"],
                "latest_actual_price": pur_pred.get("latest_actual_price"),
                "predicted_end_price": pur_pred.get("predicted_end_price"),
                "expected_change_percent": pur_pred.get("expected_change_percent"),
            },
            "verified_external_prices": ext_list[:10],
            "latest_external_benchmark": latest_ext,
            "spread_vs_market": spread_vs_market,
            "market_position": market_position,
        })

    return {
        "agmarknet_api_configured": bool(os.getenv("AGMARKNET_API_KEY", "").strip()),
        "total_verified_external_records": len(external_rows),
        "categories": categories_intel,
    }

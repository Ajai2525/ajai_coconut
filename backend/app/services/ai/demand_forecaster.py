"""
AI Feature 3: Demand Forecasting for all 5 Coconut & Copra categories.
Uses Scikit-learn regression on daily sales volume with seasonal & trend signals.
"""
from datetime import date
import math
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sklearn.model_selection import TimeSeriesSplit

from ...models import ALL_CATEGORIES, COCONUT_CATEGORIES
from .data_pipeline import load_daily_sales_df

MIN_SALES_DAYS = 10


def forecast_category_demand(category_code: str, horizon_days: int = 14) -> dict:
    name = ALL_CATEGORIES[category_code]
    unit = "pieces" if category_code in COCONUT_CATEGORIES else "kg"
    df = load_daily_sales_df(category_code=category_code)

    if df.empty or len(df) < MIN_SALES_DAYS:
        return {
            "category_code": category_code,
            "category_name": name,
            "unit": unit,
            "status": "insufficient_data",
            "message": "Insufficient data for reliable demand forecast",
            "observation_days": int(len(df)),
            "required_observation_days": MIN_SALES_DAYS,
            "historical_daily": [
                {"date": r["date"].strftime("%Y-%m-%d"), "qty": round(float(r["qty"]), 2), "revenue": round(float(r["revenue"]), 2)}
                for _, r in df.iterrows()
            ],
            "monthly_trends": [],
            "forecast": [],
            "expected_total_demand": 0.0,
            "metrics": None,
        }

    # Build continuous daily grid from first sale to max(last_sale, today)
    start_d = df["date"].min()
    end_d = max(df["date"].max(), pd.Timestamp(date.today()))
    idx = pd.date_range(start=start_d, end=end_d, freq="D")
    daily = df.set_index("date")[["qty", "revenue"]].reindex(idx, fill_value=0.0).reset_index()
    daily = daily.rename(columns={"index": "date"})

    # Monthly aggregation for trend view
    daily["month"] = daily["date"].dt.strftime("%Y-%m")
    monthly = (
        daily.groupby("month", as_index=False)
        .agg(total_qty=("qty", "sum"), total_revenue=("revenue", "sum"))
        .sort_values("month")
    )

    origin = daily["date"].min()
    daily["t"] = (daily["date"] - origin).dt.days.astype(float)
    daily["dow_sin"] = np.sin(2.0 * np.pi * daily["date"].dt.day_of_week / 7.0)
    daily["dow_cos"] = np.cos(2.0 * np.pi * daily["date"].dt.day_of_week / 7.0)
    daily["doy_sin"] = np.sin(2.0 * np.pi * daily["date"].dt.day_of_year / 365.25)
    daily["doy_cos"] = np.cos(2.0 * np.pi * daily["date"].dt.day_of_year / 365.25)
    daily["lag_1"] = daily["qty"].shift(1).bfill()
    daily["roll_7"] = daily["qty"].rolling(7, min_periods=1).mean().shift(1).bfill()

    feature_cols = ["t", "dow_sin", "dow_cos", "doy_sin", "doy_cos", "lag_1", "roll_7"]
    X = daily[feature_cols].values.astype(float)
    y = daily["qty"].values.astype(float)

    n_splits = min(4, max(2, len(daily) // 10))
    tscv = TimeSeriesSplit(n_splits=n_splits)
    cv_true, cv_pred = [], []
    for tr, te in tscv.split(X):
        if len(tr) < 5:
            continue
        m = GradientBoostingRegressor(n_estimators=60, max_depth=3, learning_rate=0.08, random_state=42)
        m.fit(X[tr], y[tr])
        cv_pred.extend(np.clip(m.predict(X[te]), 0.0, None).tolist())
        cv_true.extend(y[te].tolist())

    model = GradientBoostingRegressor(n_estimators=80, max_depth=3, learning_rate=0.08, random_state=42)
    model.fit(X, y)
    in_pred = np.clip(model.predict(X), 0.0, None)

    eval_t = np.array(cv_true) if len(cv_true) >= 4 else y
    eval_p = np.array(cv_pred) if len(cv_pred) >= 4 else in_pred
    mae = float(mean_absolute_error(eval_t, eval_p))
    rmse = float(math.sqrt(mean_squared_error(eval_t, eval_p)))

    # Forecast next horizon_days
    hist_qty = daily["qty"].tolist()
    last_dt = daily["date"].max()
    forecast = []
    for step in range(1, horizon_days + 1):
        f_dt = last_dt + pd.Timedelta(days=step)
        t_val = float((f_dt - origin).days)
        doy = float(f_dt.day_of_year)
        dow = float(f_dt.day_of_week)
        x_row = np.array([[
            t_val,
            math.sin(2.0 * math.pi * dow / 7.0),
            math.cos(2.0 * math.pi * dow / 7.0),
            math.sin(2.0 * math.pi * doy / 365.25),
            math.cos(2.0 * math.pi * doy / 365.25),
            hist_qty[-1],
            float(np.mean(hist_qty[-7:])),
        ]])
        pred_q = max(0.0, float(model.predict(x_row)[0]))
        hist_qty.append(pred_q)
        forecast.append({
            "date": f_dt.strftime("%Y-%m-%d"),
            "predicted_qty": round(pred_q, 2),
            "lower_bound": round(max(0.0, pred_q - rmse), 2),
            "upper_bound": round(pred_q + rmse, 2),
        })

    recent_avg = float(daily["qty"].tail(14).mean())
    expected_total = round(sum(f["predicted_qty"] for f in forecast), 2)

    return {
        "category_code": category_code,
        "category_name": name,
        "unit": unit,
        "status": "trained",
        "algorithm": "Scikit-learn GradientBoostingRegressor (Calendar + Lag Features)",
        "observation_days": int(len(df)),
        "recent_daily_avg": round(recent_avg, 2),
        "expected_total_demand": expected_total,
        "metrics": {"mae": round(mae, 2), "rmse": round(rmse, 2)},
        "historical_daily": [
            {
                "date": r["date"].strftime("%Y-%m-%d"),
                "actual_qty": round(float(r["qty"]), 2),
                "fitted_qty": round(float(in_pred[idx_i]), 2),
            }
            for idx_i, (_, r) in enumerate(daily.tail(35).iterrows())
        ],
        "monthly_trends": [
            {
                "month": r["month"],
                "total_qty": round(float(r["total_qty"]), 2),
                "total_revenue": round(float(r["total_revenue"]), 2),
            }
            for _, r in monthly.iterrows()
        ],
        "forecast": forecast,
    }


def forecast_all_demand(horizon_days: int = 14) -> dict:
    cats = [forecast_category_demand(code, horizon_days=horizon_days) for code in ALL_CATEGORIES]
    # Rank by recent/expected revenue or volume within division
    trained = [c for c in cats if c["status"] == "trained"]
    high_demand = sorted(trained, key=lambda x: x["expected_total_demand"], reverse=True)[:2]
    low_demand = sorted(trained, key=lambda x: x["expected_total_demand"])[:2]
    return {
        "horizon_days": horizon_days,
        "categories": cats,
        "high_demand_products": [{"category_code": c["category_code"], "category_name": c["category_name"], "expected_total": c["expected_total_demand"], "unit": c["unit"]} for c in high_demand],
        "low_demand_products": [{"category_code": c["category_code"], "category_name": c["category_name"], "expected_total": c["expected_total_demand"], "unit": c["unit"]} for c in low_demand],
    }

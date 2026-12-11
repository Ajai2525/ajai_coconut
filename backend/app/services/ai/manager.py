"""AI Model Training, Evaluation History, and APScheduler Retraining Manager."""
from datetime import datetime, timedelta
from decimal import Decimal
import json
from apscheduler.schedulers.background import BackgroundScheduler

from ...extensions import db
from ...models import ALL_CATEGORIES, AIModelRun, AIPrediction
from .demand_forecaster import forecast_category_demand
from .price_predictor import predict_category_price

_scheduler = None


def retrain_all_models(horizon_days: int = 14) -> dict:
    """Train/evaluate price and demand models for all 5 categories and log runs & prediction history."""
    runs = []
    # Price Prediction Models (sale price)
    for code in ALL_CATEGORIES:
        res = predict_category_price(code, price_type="sale", horizon_days=horizon_days)
        metrics = res.get("metrics") or {}
        run = AIModelRun(
            model_type="price_prediction",
            category_code=code,
            algorithm=res.get("algorithm", "Ridge Time-Series"),
            training_samples=res["data_availability"]["observation_days"],
            mae=metrics.get("mae"),
            rmse=metrics.get("rmse"),
            mape=metrics.get("mape"),
            r2_score=metrics.get("r2_score"),
            status=res["status"],
            details_json=json.dumps({"message": res["message"], "unit": res["unit"]}),
        )
        db.session.add(run)
        db.session.flush()
        runs.append(run.to_dict())

        if res["status"] == "trained":
            for f in res["forecast"][:7]:
                db.session.add(AIPrediction(
                    prediction_type="price",
                    category_code=code,
                    target_date=datetime.strptime(f["date"], "%Y-%m-%d").date(),
                    horizon_days=horizon_days,
                    predicted_value=Decimal(str(f["predicted_price"])),
                    lower_bound=Decimal(str(f["lower_bound"])),
                    upper_bound=Decimal(str(f["upper_bound"])),
                    confidence_level=Decimal(str(f["confidence_percent"])),
                    model_run_id=run.id,
                ))

    # Demand Forecast Models
    for code in ALL_CATEGORIES:
        d_res = forecast_category_demand(code, horizon_days=horizon_days)
        d_metrics = d_res.get("metrics") or {}
        d_run = AIModelRun(
            model_type="demand_forecast",
            category_code=code,
            algorithm=d_res.get("algorithm", "GradientBoostingRegressor"),
            training_samples=d_res.get("observation_days", 0),
            mae=d_metrics.get("mae"),
            rmse=d_metrics.get("rmse"),
            status=d_res["status"],
            details_json=json.dumps({"expected_total_demand": d_res.get("expected_total_demand", 0)}),
        )
        db.session.add(d_run)
        db.session.flush()
        runs.append(d_run.to_dict())

        if d_res["status"] == "trained":
            for f in d_res["forecast"][:7]:
                db.session.add(AIPrediction(
                    prediction_type="demand",
                    category_code=code,
                    target_date=datetime.strptime(f["date"], "%Y-%m-%d").date(),
                    horizon_days=horizon_days,
                    predicted_value=Decimal(str(f["predicted_qty"])),
                    lower_bound=Decimal(str(f["lower_bound"])),
                    upper_bound=Decimal(str(f["upper_bound"])),
                    model_run_id=d_run.id,
                ))

    db.session.commit()
    return {"retrained_count": len(runs), "runs": runs}


def start_ai_scheduler(app):
    global _scheduler
    hours = app.config.get("AI_RETRAIN_INTERVAL_HOURS", 12)
    if app.config.get("TESTING") or hours <= 0 or _scheduler is not None:
        return

    def _job():
        with app.app_context():
            try:
                retrain_all_models()
            except Exception:
                db.session.rollback()

    _scheduler = BackgroundScheduler(daemon=True)
    _scheduler.add_job(_job, "interval", hours=hours, id="cocosmart_ai_retrain", replace_existing=True)

    def _daily_summary_job():
        with app.app_context():
            try:
                from .daily_summary import generate_daily_summary
                generate_daily_summary(persist=True)
            except Exception:
                db.session.rollback()

    _scheduler.add_job(_daily_summary_job, "interval", hours=6, id="cocosmart_daily_summary", replace_existing=True)
    _scheduler.start()

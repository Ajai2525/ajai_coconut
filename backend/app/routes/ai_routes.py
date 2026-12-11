import json
import os
import uuid
from decimal import Decimal
from flask import Blueprint, current_app, g, jsonify, request
from werkzeug.utils import secure_filename

from ..auth import require_auth
from ..extensions import db
from ..models import ALL_CATEGORIES, AIModelRun, AIPrediction, AnomalyResolution, Batch, DailySummary, ProductStock, QualityAnalysis
from ..services.ai.anomaly_detector import detect_all_anomalies
from ..services.ai.assistant import answer_business_query
from ..services.ai.daily_summary import generate_daily_summary
from ..services.ai.demand_forecaster import forecast_all_demand
from ..services.ai.manager import retrain_all_models
from ..services.ai.market_intel import get_market_price_intelligence, record_verified_external_price, try_fetch_agmarknet_verified
from ..services.ai.price_predictor import predict_all_categories_prices
from ..services.ai.profit_insights import generate_profit_insights
from ..services.ai.quality_analyzer import analyze_quality_image
from ..services.ai.recommendations import generate_smart_recommendations
from ..services.ai.stock_predictor import analyze_stock_predictions
from ..services.ai.transport_intel import analyze_transportation_intelligence
from ..utils.audit import log_audit

ai_bp = Blueprint("ai", __name__, url_prefix="/api/ai")


@ai_bp.get("/overview")
@require_auth(permission="view_ai")
def ai_overview():
    """Unified summary payload for the CocoSmart AI Intelligence Center."""
    horizon = min(30, max(7, request.args.get("horizon_days", default=14, type=int)))
    price_type = request.args.get("price_type", default="sale")
    if price_type not in ("sale", "purchase"):
        price_type = "sale"

    runs = [r.to_dict() for r in AIModelRun.query.order_by(AIModelRun.id.desc()).limit(15).all()]
    pred_history = [p.to_dict() for p in AIPrediction.query.order_by(AIPrediction.id.desc()).limit(25).all()]

    return jsonify({
        "price_predictions": predict_all_categories_prices(price_type=price_type, horizon_days=horizon),
        "stock_predictions": analyze_stock_predictions(horizon_days=horizon),
        "demand_forecast": forecast_all_demand(horizon_days=horizon),
        "profit_insights": generate_profit_insights(),
        "transport_intelligence": analyze_transportation_intelligence(),
        "anomalies": detect_all_anomalies(include_resolved=True),
        "recommendations": generate_smart_recommendations(),
        "model_runs": runs,
        "prediction_history": pred_history,
    })


@ai_bp.get("/price-prediction")
@require_auth(permission="view_ai")
def price_prediction():
    horizon = min(30, max(7, request.args.get("horizon_days", default=14, type=int)))
    price_type = request.args.get("price_type", default="sale")
    if price_type not in ("sale", "purchase"):
        price_type = "sale"
    return jsonify(predict_all_categories_prices(price_type=price_type, horizon_days=horizon))


@ai_bp.get("/stock-prediction")
@require_auth(permission="view_ai")
def stock_prediction():
    horizon = min(60, max(7, request.args.get("horizon_days", default=14, type=int)))
    return jsonify(analyze_stock_predictions(horizon_days=horizon))


@ai_bp.get("/demand-forecast")
@require_auth(permission="view_ai")
def demand_forecast():
    horizon = min(30, max(7, request.args.get("horizon_days", default=14, type=int)))
    return jsonify(forecast_all_demand(horizon_days=horizon))


@ai_bp.get("/profit-insights")
@require_auth(permission="view_finance")
def profit_insights():
    return jsonify(generate_profit_insights())


@ai_bp.get("/transport-intelligence")
@require_auth(permission="view_ai")
def transport_intelligence():
    return jsonify(analyze_transportation_intelligence())


@ai_bp.get("/recommendations")
@require_auth(permission="view_ai")
def recommendations():
    return jsonify(generate_smart_recommendations())


@ai_bp.get("/quality-analysis")
@require_auth(permission="view_ai")
def list_quality_analyses():
    rows = [q.to_dict() for q in QualityAnalysis.query.order_by(QualityAnalysis.id.desc()).limit(25).all()]
    return jsonify({"analyses": rows})


@ai_bp.post("/quality-analysis")
@require_auth(permission="view_ai")
def upload_quality_analysis():
    if "image" not in request.files:
        return jsonify({"error": "Image file ('image') is required"}), 400
    file = request.files["image"]
    if not file.filename:
        return jsonify({"error": "No file selected"}), 400

    category_code = (request.form.get("category_code") or "full_dry_copra").strip().lower()
    if category_code not in ALL_CATEGORIES:
        return jsonify({"error": f"Invalid category '{category_code}'"}), 400

    batch_id = request.form.get("batch_id", type=int)
    ref_width = request.form.get("reference_width_cm", type=float)
    moisture_raw = request.form.get("moisture_meter_percent")
    moisture_device = (request.form.get("moisture_device") or "").strip() or None

    moisture_val = None
    if moisture_raw not in (None, ""):
        try:
            moisture_val = float(moisture_raw)
            if not (0.0 <= moisture_val <= 95.0):
                return jsonify({"error": "Moisture-meter reading must be between 0% and 95%"}), 400
        except ValueError:
            return jsonify({"error": "Invalid moisture-meter reading"}), 400

    image_bytes = file.read()
    try:
        cv_result = analyze_quality_image(
            image_bytes=image_bytes,
            category_code=category_code,
            reference_width_cm=ref_width,
        )
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    os.makedirs(current_app.config["UPLOAD_FOLDER"], exist_ok=True)
    safe_name = f"{uuid.uuid4().hex[:8]}_{secure_filename(file.filename)}"
    save_path = os.path.join(current_app.config["UPLOAD_FOLDER"], safe_name)
    with open(save_path, "wb") as f:
        f.write(image_bytes)

    division = "coconut" if category_code in ("green_coconut", "black_coconut") else "copra"
    record = QualityAnalysis(
        division=division,
        category_code=category_code,
        batch_id=batch_id,
        image_filename=safe_name,
        dominant_color_label=cv_result["dominant_color_label"],
        hsv_stats_json=json.dumps(cv_result["hsv_stats"]),
        contour_count=cv_result["contour_count"],
        estimated_size_px=cv_result["estimated_size_px"],
        aspect_ratio=cv_result["aspect_ratio"],
        circularity=cv_result["circularity"],
        damage_area_percent=cv_result["damage_area_percent"],
        surface_roughness_score=cv_result["surface_roughness_score"],
        brightness_uniformity=cv_result["brightness_uniformity"],
        visual_grade_estimate=cv_result["visual_grade_estimate"],
        defect_class=cv_result["defect_class"],
        defect_confidence_percent=cv_result["defect_confidence_percent"],
        class_probabilities_json=json.dumps(cv_result["class_probabilities"]),
        visual_summary=cv_result["visual_summary"],
        scientific_disclaimer=cv_result["scientific_disclaimer"],
        moisture_meter_percent=Decimal(f"{moisture_val:.2f}") if moisture_val is not None else None,
        moisture_device=moisture_device,
        analyzed_by=g.current_user.id,
    )
    db.session.add(record)

    # If linked to a batch and a physical moisture reading was provided, sync it on the batch too
    if batch_id and moisture_val is not None:
        batch = db.session.get(Batch, batch_id)
        if batch:
            batch.moisture_meter_percent = Decimal(f"{moisture_val:.2f}")
            batch.moisture_device = moisture_device or "Digital Moisture Meter"

    db.session.flush()
    log_audit("ai_quality_analysis", "quality_analysis", record.id, {
        "category_code": category_code,
        "visual_grade": cv_result["visual_grade_estimate"],
        "moisture_meter_percent": moisture_val,
    })
    db.session.commit()
    return jsonify({"analysis": record.to_dict()}), 201


@ai_bp.post("/assistant")
@require_auth()
def business_assistant():
    data = request.get_json(silent=True) or {}
    question = data.get("question") or ""
    language = data.get("language")
    res = answer_business_query(question, g.current_user, language=language)
    return jsonify(res)


@ai_bp.post("/retrain")
@require_auth(permission="manage_ai")
def retrain():
    data = request.get_json(silent=True) or {}
    horizon = min(30, max(7, int(data.get("horizon_days") or 14)))
    res = retrain_all_models(horizon_days=horizon)
    log_audit("ai_retrain_models", "ai_model_run", None, {"retrained_count": res["retrained_count"]})
    db.session.commit()
    return jsonify(res)


@ai_bp.get("/models")
@require_auth(permission="view_ai")
def model_performance():
    runs = [r.to_dict() for r in AIModelRun.query.order_by(AIModelRun.id.desc()).limit(30).all()]
    history = [p.to_dict() for p in AIPrediction.query.order_by(AIPrediction.id.desc()).limit(40).all()]
    return jsonify({"model_runs": runs, "prediction_history": history})


@ai_bp.get("/anomalies")
@require_auth(permission="view_ai")
def get_anomalies():
    include_resolved = request.args.get("include_resolved", "true").lower() in ("1", "true", "yes")
    return jsonify(detect_all_anomalies(include_resolved=include_resolved))


@ai_bp.post("/anomalies/resolve")
@require_auth(permission="manage_finance")
def resolve_anomaly():
    data = request.get_json(silent=True) or {}
    key = (data.get("anomaly_key") or "").strip()
    atype = (data.get("anomaly_type") or "").strip()
    status = (data.get("status") or "resolved").strip().lower()
    note = (data.get("resolution_note") or "").strip()
    if not key or atype not in ("expense", "stock_discrepancy", "duplicate_tx"):
        return jsonify({"error": "Valid anomaly_key and anomaly_type are required"}), 400
    if status not in ("resolved", "dismissed"):
        return jsonify({"error": "Status must be 'resolved' or 'dismissed'"}), 400

    existing = AnomalyResolution.query.filter_by(anomaly_key=key).first()
    if existing:
        existing.status = status
        existing.resolution_note = note
        existing.resolved_by = g.current_user.id
        res = existing
    else:
        res = AnomalyResolution(
            anomaly_key=key,
            anomaly_type=atype,
            status=status,
            resolution_note=note,
            resolved_by=g.current_user.id,
        )
        db.session.add(res)
    db.session.flush()
    log_audit("resolve_anomaly", "anomaly_resolution", res.id, {"anomaly_key": key, "status": status})
    db.session.commit()
    return jsonify({"resolution": res.to_dict()})


@ai_bp.patch("/stock-settings/<category_code>")
@require_auth(permission="manage_ai")
def update_stock_settings(category_code):
    if category_code not in ALL_CATEGORIES:
        return jsonify({"error": f"Unknown category '{category_code}'"}), 400
    stk = ProductStock.query.filter_by(category_code=category_code).first()
    if not stk:
        return jsonify({"error": "Stock record not found"}), 404
    data = request.get_json(silent=True) or {}
    if "lead_time_days" in data:
        lt = int(data["lead_time_days"])
        if lt < 1 or lt > 90:
            return jsonify({"error": "lead_time_days must be between 1 and 90"}), 400
        stk.lead_time_days = lt
    if "reorder_level" in data:
        rl = float(data["reorder_level"])
        if rl < 0:
            return jsonify({"error": "reorder_level cannot be negative"}), 400
        stk.reorder_level = Decimal(f"{rl:.3f}")
    if "preferred_supplier_id" in data:
        stk.preferred_supplier_id = int(data["preferred_supplier_id"]) if data["preferred_supplier_id"] else None
    log_audit("update_stock_settings", "product_stock", stk.id, {
        "category_code": category_code, "lead_time_days": stk.lead_time_days,
    })
    db.session.commit()
    return jsonify({"stock": stk.to_dict()})


@ai_bp.get("/market-intelligence")
@require_auth(permission="view_ai")
def market_intelligence():
    horizon = min(30, max(7, request.args.get("horizon_days", default=14, type=int)))
    return jsonify(get_market_price_intelligence(horizon_days=horizon))


@ai_bp.post("/market-prices")
@require_auth(permission="manage_ai")
def add_verified_market_price():
    data = request.get_json(silent=True) or {}
    try:
        row = record_verified_external_price(data, user_id=g.current_user.id)
        db.session.flush()
        log_audit("add_verified_market_price", "external_market_price", row.id, {
            "category_code": row.category_code, "market_name": row.market_name, "source_name": row.source_name,
        })
        db.session.commit()
        return jsonify({"market_price": row.to_dict()}), 201
    except (TypeError, ValueError) as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400


@ai_bp.post("/market-prices/fetch-agmarknet")
@require_auth(permission="manage_ai")
def fetch_agmarknet():
    data = request.get_json(silent=True) or {}
    commodity = (data.get("commodity") or "Coconut").strip()
    return jsonify(try_fetch_agmarknet_verified(commodity=commodity))


@ai_bp.get("/daily-summaries")
@require_auth(permission="view_finance")
def list_daily_summaries():
    rows = [d.to_dict() for d in DailySummary.query.order_by(DailySummary.summary_date.desc()).limit(30).all()]
    if not rows:
        # Generate today's snapshot automatically if none saved yet
        today_sum = generate_daily_summary(persist=True)
        rows = [today_sum]
    return jsonify({"summaries": rows})


@ai_bp.post("/daily-summaries/generate")
@require_auth(permission="manage_ai")
def trigger_daily_summary():
    data = request.get_json(silent=True) or {}
    from datetime import datetime as dt_cls
    target = dt_cls.strptime(data["summary_date"][:10], "%Y-%m-%d").date() if data.get("summary_date") else None
    res = generate_daily_summary(target_date=target, persist=True)
    log_audit("generate_daily_summary", "daily_summary", res.get("id"), {"summary_date": res.get("summary_date")})
    db.session.commit()
    return jsonify({"summary": res}), 201

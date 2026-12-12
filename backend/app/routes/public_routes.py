"""Public corporate website APIs for CocoSmart (non-confidential catalog, OpenCV preview, enquiries)."""
import re
from flask import Blueprint, g, jsonify, request
from ..auth import require_auth
from ..extensions import db
from ..models import (
    ALL_CATEGORIES,
    AIModelRun,
    Batch,
    COCONUT_CATEGORIES,
    COPRA_CATEGORIES,
    ExternalMarketPrice,
    ProductStock,
    PublicEnquiry,
    Vehicle,
)
from ..services.ai.quality_analyzer import SCIENTIFIC_DISCLAIMER, analyze_quality_image
from ..utils.audit import log_audit

public_bp = Blueprint("public", __name__, url_prefix="/api/public")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

PUBLIC_PRODUCT_CATALOG = {
    "green_coconut": {
        "slug": "green-coconut",
        "division": "Coconut",
        "unit_display": "Pieces",
        "characteristics": [
            "Freshly harvested tender and semi-mature green coconuts",
            "Individually graded by size, husk appearance, and batch traceability",
            "Tracked in pieces across farm procurement, warehouse storage, and dispatch",
        ],
        "packaging": "Loose farm lots, count-verified crates, and tagged pallets",
        "image": "/images/green-coconut.jpg",
    },
    "black_coconut": {
        "slug": "black-coconut",
        "division": "Coconut",
        "unit_display": "Pieces",
        "characteristics": [
            "Mature dark-shelled coconuts suited for commercial trade and copra processing",
            "Sorted by shell integrity, external inspection, and farm-lot QR batch code",
            "Maintained as a distinct category with independent pricing and inventory",
        ],
        "packaging": "Ventilated gunny sacks and count-verified bulk lots",
        "image": "/images/black-coconut.jpg",
    },
    "full_dry_copra": {
        "slug": "full-dry-copra",
        "division": "Copra",
        "unit_display": "Kilograms / Tonnes / Bags",
        "characteristics": [
            "Fully dried copra cups managed separately from semi-dry and sulphur-free lots",
            "Evaluated with separate physical moisture-meter readings stored in batch logs",
            "Converted accurately across kg, metric tonnes, and standard bag weights",
        ],
        "packaging": "Tare-calibrated burlap bags and metric-tonne bulk dispatches",
        "image": "/images/full-dry-copra.jpg",
    },
    "half_dry_copra": {
        "slug": "half-dry-copra",
        "division": "Copra",
        "unit_display": "Kilograms / Tonnes / Bags",
        "characteristics": [
            "Semi-dried copra lots stored and tracked independently for controlled drying",
            "Recorded with physical moisture-meter checks and bag-tare calculations",
            "Full batch traceability from grower intake through transport to buyer invoice",
        ],
        "packaging": "Breathable woven jute sacks with batch QR lot tags",
        "image": "/images/half-dry-copra.jpg",
    },
    "without_sulphur_copra": {
        "slug": "without-sulphur-copra",
        "division": "Copra",
        "unit_display": "Kilograms / Tonnes / Bags",
        "characteristics": [
            "Natural copra processed without sulphur treatment, tracked in a dedicated category",
            "Visually inspected for surface appearance alongside separate moisture logging",
            "Never mixed in stock ledgers or pricing schedules with other copra grades",
        ],
        "packaging": "Dedicated food-grade-clean liners and batch-tagged sacks",
        "image": "/images/without-sulphur-copra.jpg",
    },
}


@public_bp.get("/catalog")
def get_public_catalog():
    """Return non-confidential product specifications and live availability flags."""
    stocks = {s.category_code: s for s in ProductStock.query.all()}
    active_batches = Batch.query.filter(Batch.remaining_qty > 0).all()
    batch_counts = {}
    for b in active_batches:
        batch_counts[b.category_code] = batch_counts.get(b.category_code, 0) + 1

    vehicles_count = Vehicle.query.count()
    trained_models_count = AIModelRun.query.count()

    products = []
    for code, name in ALL_CATEGORIES.items():
        spec = PUBLIC_PRODUCT_CATALOG[code]
        stock_row = stocks.get(code)
        qty = float(stock_row.current_stock) if stock_row else 0.0
        products.append(
            {
                "category_code": code,
                "name": name,
                "slug": spec["slug"],
                "division": spec["division"],
                "unit_display": spec["unit_display"],
                "characteristics": spec["characteristics"],
                "packaging": spec["packaging"],
                "image": spec["image"],
                "in_stock": qty > 0,
                "available_batches_count": batch_counts.get(code, 0),
                "has_active_records": stock_row is not None and qty > 0,
            }
        )

    return jsonify(
        {
            "brand": "Ajai Coconuts",
            "tagline": "Smart Solutions for a Smarter Coconut Business",
            "products": products,
            "platform_capabilities": {
                "coconut_categories": len(COCONUT_CATEGORIES),
                "copra_categories": len(COPRA_CATEGORIES),
                "supported_languages": 12,
                "registered_fleet_vehicles": vehicles_count,
                "tracked_ai_models": trained_models_count,
            },
        }
    )


@public_bp.get("/ai-overview")
def get_public_ai_overview():
    """Return non-confidential AI capability status and verified benchmark counts without leaking private financials."""
    metrics = AIModelRun.query.order_by(AIModelRun.trained_at.desc()).all()
    by_cat = {}
    for m in metrics:
        key = f"{m.model_type}:{m.category_code or 'general'}"
        if key not in by_cat:
            by_cat[key] = {
                "model_type": m.model_type,
                "algorithm": m.algorithm,
                "category_code": m.category_code,
                "category_name": ALL_CATEGORIES.get(m.category_code, m.category_code) if m.category_code else None,
                "status": m.status,
                "sample_count": m.training_samples,
                "r2_score": round(float(m.r2_score), 3) if m.r2_score is not None else None,
                "trained_at": m.trained_at.isoformat() if m.trained_at else None,
            }

    market_rows = ExternalMarketPrice.query.order_by(ExternalMarketPrice.price_date.desc()).limit(10).all()

    return jsonify(
        {
            "public_notice": (
                "Private financial projections, stock replenishment quantities, and conversational database queries "
                "require staff authentication to protect commercial business data."
            ),
            "models": list(by_cat.values()),
            "verified_market_benchmarks_count": len(market_rows),
            "verified_market_benchmarks": [r.to_dict() for r in market_rows],
            "insufficient_data_message": "Insufficient data for reliable prediction" if not metrics else None,
        }
    )


@public_bp.post("/ai-quality-preview")
def public_ai_quality_preview():
    """Allow public visitors to test real OpenCV visible-characteristic image analysis without exposing DB records."""
    if "image" not in request.files:
        return jsonify({"error": "Please select a JPG, PNG, or WEBP image file"}), 400
    f = request.files["image"]
    raw = f.read()
    if not raw:
        return jsonify({"error": "Uploaded file is empty"}), 400
    if len(raw) > 8 * 1024 * 1024:
        return jsonify({"error": "Image size must be under 8 MB"}), 400

    category_code = (request.form.get("category_code") or "green_coconut").strip()
    if category_code not in ALL_CATEGORIES:
        return jsonify({"error": f"Unsupported product category: {category_code}"}), 400

    ref_width = request.form.get("reference_width_cm")
    ref_val = None
    if ref_width not in (None, ""):
        try:
            ref_val = float(ref_width)
            if ref_val <= 0:
                ref_val = None
        except ValueError:
            ref_val = None

    try:
        analysis = analyze_quality_image(raw, category_code=category_code, reference_width_cm=ref_val)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    return jsonify(
        {
            "category_code": category_code,
            "category_name": ALL_CATEGORIES[category_code],
            "analysis": analysis,
            "scientific_disclaimer": SCIENTIFIC_DISCLAIMER,
        }
    )


@public_bp.post("/enquiries")
def submit_public_enquiry():
    """Validate and persist a contact or product enquiry in PostgreSQL."""
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip()
    phone = (data.get("phone") or "").strip()
    message = (data.get("message") or "").strip()
    inquiry_type = (data.get("inquiry_type") or "general").strip().lower()
    product_category = (data.get("product_category") or "").strip() or None
    company_name = (data.get("company_name") or "").strip() or None
    quantity_interest = (data.get("quantity_interest") or "").strip() or None
    source_page = (data.get("source_page") or "contact").strip()[:64]

    if len(name) < 2:
        return jsonify({"error": "Please provide your full name (at least 2 characters)."}), 400
    if not EMAIL_RE.match(email):
        return jsonify({"error": "Please provide a valid email address."}), 400
    if len(re.sub(r"[^0-9+]", "", phone)) < 7:
        return jsonify({"error": "Please provide a valid contact phone number."}), 400
    if len(message) < 8:
        return jsonify({"error": "Please enter an enquiry message (at least 8 characters)."}), 400
    if inquiry_type not in {"general", "product", "transport", "ai_demo"}:
        inquiry_type = "general"
    if product_category and product_category not in ALL_CATEGORIES:
        return jsonify({"error": "Selected product category is invalid."}), 400

    enquiry = PublicEnquiry(
        name=name,
        company_name=company_name,
        email=email,
        phone=phone,
        inquiry_type=inquiry_type,
        product_category=product_category,
        quantity_interest=quantity_interest,
        message=message,
        source_page=source_page,
        status="new",
    )
    db.session.add(enquiry)
    db.session.commit()

    return jsonify({"enquiry": enquiry.to_dict(), "message": "Enquiry recorded successfully."}), 201


@public_bp.get("/enquiries")
@require_auth(permission="manage_parties")
def list_public_enquiries():
    """Authorized view of website enquiries inside the private management portal."""
    rows = PublicEnquiry.query.order_by(PublicEnquiry.created_at.desc()).all()
    return jsonify({"enquiries": [r.to_dict() for r in rows]})


@public_bp.patch("/enquiries/<int:enquiry_id>")
@require_auth(permission="manage_parties")
def update_public_enquiry_status(enquiry_id):
    """Update enquiry follow-up status (new | contacted | closed)."""
    enquiry = db.session.get(PublicEnquiry, enquiry_id)
    if not enquiry:
        return jsonify({"error": "Enquiry not found"}), 404
    data = request.get_json(silent=True) or {}
    status = (data.get("status") or "").strip().lower()
    if status not in {"new", "contacted", "closed"}:
        return jsonify({"error": "Status must be new, contacted, or closed"}), 400
    enquiry.status = status
    log_audit("update_enquiry_status", "public_enquiry", enquiry.id, {"status": status}, user=g.current_user)
    db.session.commit()
    return jsonify({"enquiry": enquiry.to_dict()})

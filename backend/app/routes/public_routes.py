"""Public corporate website APIs for Ajai Coconuts (CMS content, media upload, catalog, OpenCV preview, enquiries)."""
import copy
import json
import os
import re
import uuid
import cv2
import numpy as np
from flask import Blueprint, current_app, g, jsonify, request, send_from_directory
from werkzeug.utils import secure_filename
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
    WebsiteContent,
)
from ..services.ai.quality_analyzer import SCIENTIFIC_DISCLAIMER, analyze_quality_image
from ..utils.audit import log_audit

public_bp = Blueprint("public", __name__, url_prefix="/api/public")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}

DEFAULT_SITE_CONTENT = {
    "brand": {
        "brand_name": "Ajai Coconuts",
        "brand_subtitle": "Coconut & Copra Intelligence",
        "logo_url": "/images/ajai-coconuts-logo.png",
        "tagline": "Smart Solutions for a Smarter Coconut Business",
        "footer_description": "Genuine AI-powered coconut and copra enterprise combining trade operations, fleet logistics, and machine learning intelligence.",
        "footer_copyright": "Ajai Coconuts (Ajai Farms) — Coconut Business & AI Intelligence Platform.",
    },
    "contact": {
        "business_name": "Ajai Farms",
        "phone": "+91 6369082525",
        "whatsapp_number": "916369082525",
        "email": "nvajai07@gmail.com",
        "address": "Ajai Farms, Periya Kamitiyar Thoppu, Chinna Negamam - 642120, Pollachi, Tamil Nadu, India",
        "operating_hours": "Monday – Saturday, 08:30 AM – 06:30 PM IST",
        "map_query": "Chinna Negamam 642120 Pollachi Tamil Nadu India",
    },
    "home": {
        "hero_heading": "Growing the Future of Coconut Business",
        "hero_subheading": "Discover smarter coconut sourcing, copra management, processing, transportation and AI-powered business intelligence.",
        "hero_cta_explore": "Explore Our Business",
        "hero_cta_ai": "Discover AI Intelligence",
        "hero_image": "/images/hero-plantation.jpg",
        "about_badge": "About Ajai Coconuts",
        "about_title": "Integrated Coconut Agriculture, Copra Processing & AI Intelligence",
        "about_intro": "Ajai Coconuts connects coconut sourcing, segregated copra grading, dedicated fleet transportation, and database-grounded AI analytics into one unified platform.",
        "about_image": "/images/about-processing.jpg",
        "coconut_showcase_title": "Coconut Products Showcase",
        "copra_showcase_title": "Copra Products Showcase",
        "capabilities_title": "Core Business Capabilities",
        "ai_tech_title": "AI-Powered Agricultural Intelligence",
        "quality_title": "Quality Assurance & Transparent Accounting",
        "quality_description": "Ajai Coconuts enforces scientific honesty in agricultural grading. Optical photographs evaluate visible skin/shell appearance and surface blemishes, while actual copra moisture percentages are measured physically via moisture meters and stored in verifiable batch logs.",
        "logistics_title": "Transportation & Fleet Logistics",
        "logistics_description": "Manage agricultural trucks, assigned drivers, pickup-to-delivery routes, loading vs unloading weights, fuel usage, tolls, and scheduled vehicle maintenance in one unified ledger linked straight to batches and invoices.",
        "transport_image": "/images/transport-fleet.jpg",
        "why_title": "Why Choose Ajai Coconuts",
        "contact_heading": "Connect With Ajai Coconuts Trade & Technology Desk",
        "contact_description": "Submit wholesale supply enquiries for Green Coconut, Black Coconut, or Copra grades, or schedule a walkthrough of the Ajai Coconuts AI Intelligence platform.",
    },
    "about": {
        "header_eyebrow": "Company Profile & Operating Standards",
        "page_title": "About Ajai Coconuts",
        "header_subtitle": "Ajai Coconuts unites commercial coconut and copra trade operations, dedicated transport logistics, and genuine artificial intelligence into a single accountable platform.",
        "story_title": "Built for Modern Agricultural Trade Integrity",
        "story_body": "Based at Ajai Farms in Chinna Negamam, Pollachi, Tamil Nadu, Ajai Coconuts is engineered to help commercial coconut traders, copra processors, and mill suppliers run transparent, traceable, data-verified supply chains without inventory mixing or double-counted logistics costs.",
        "vision_title": "Business Vision",
        "vision_body": "To modernize traditional coconut and copra trading into an intelligent, batch-traceable agricultural enterprise where growers, processors, transporters, and buyers operate with complete clarity on weight, quality, pricing, and profitability.",
        "mission_title": "Mission",
        "mission_body": "Deliver disciplined category separation across Green Coconut, Black Coconut, Full Dry Copra, Half Dry Copra, and Without Sulphur Copra — backed by practical Scikit-learn forecasting, OpenCV surface inspection, and audited financial ledgers.",
        "legal_entity_name": "Ajai Farms (Ajai Coconuts)",
        "operations_location": "Periya Kamitiyar Thoppu, Chinna Negamam - 642120, Pollachi, Tamil Nadu, India",
        "certifications_note": "[Add Verified FSSAI / APEDA / GST Numbers Here]",
    },
    "products": {
        "green_coconut": {
            "name": "Green Coconut",
            "slug": "green-coconut",
            "division": "Coconut",
            "unit_display": "Pieces",
            "short_desc": "Freshly harvested green coconuts sorted in piece-accurate farm batches for wholesale distribution.",
            "long_desc": "Ajai Coconuts sources Green Coconuts directly from partner groves and farmer suppliers, tracking every lot in pieces with clear farm-batch QR traceability from harvest gate to buyer delivery.",
            "characteristics": [
                "Strictly tracked in Pieces across procurement, storage, and dispatch",
                "Segregated from Black Coconut stock and pricing ledgers",
                "Visual husk inspection recorded alongside farm-lot origin batch codes",
                "Linked directly to trip manifests for accurate transport cost attribution",
            ],
            "packaging": "Ventilated count-verified farm crates, loose sorted lots, and tagged pallets",
            "image": "/images/green-coconut.jpg",
        },
        "black_coconut": {
            "name": "Black Coconut",
            "slug": "black-coconut",
            "division": "Coconut",
            "unit_display": "Pieces",
            "short_desc": "Mature dark-shelled coconuts graded for culinary supply, wholesale trade, and copra processing.",
            "long_desc": "Mature Black Coconuts are sourced, sorted by shell maturity and count, and managed in an independent inventory stream designed for high-reliability wholesale and industrial processing supply.",
            "characteristics": [
                "Independent stock ledger measured in Pieces with zero cross-category mixing",
                "Assessed for external shell integrity via OpenCV visual inspection logs",
                "Batch-linked to supplier invoices, weighbridge trips, and buyer orders",
                "Supports copra yield planning via the Ajai Coconuts Yield Estimator",
            ],
            "packaging": "Breathable gunny sacks and count-audited bulk warehouse stacks",
            "image": "/images/black-coconut.jpg",
        },
        "full_dry_copra": {
            "name": "Full Dry Copra",
            "slug": "full-dry-copra",
            "division": "Copra",
            "unit_display": "Kilograms / Tonnes / Bags",
            "short_desc": "Thoroughly dried commercial copra cups tracked across kg, metric tonnes, and tare-calibrated bags.",
            "long_desc": "Full Dry Copra is maintained as a dedicated copra grade at Ajai Coconuts with exact weight conversions between kilograms, tonnes, and bags, plus physically measured moisture-meter readings logged per batch.",
            "characteristics": [
                "Dedicated inventory separate from Half Dry and Without Sulphur Copra",
                "Unit precision across Kilograms, Metric Tonnes, and Tare-Calibrated Bags",
                "Separate physical moisture-meter percentages recorded alongside visual notes",
                "Full purchase-to-transport-to-sale QR traceability",
            ],
            "packaging": "Tare-weighted burlap sacks and bulk metric-tonne commercial loads",
            "image": "/images/full-dry-copra.jpg",
        },
        "half_dry_copra": {
            "name": "Half Dry Copra",
            "slug": "half-dry-copra",
            "division": "Copra",
            "unit_display": "Kilograms / Tonnes / Bags",
            "short_desc": "Semi-dried coconut copra lots managed with transparent moisture logs and dedicated drying-yard traceability.",
            "long_desc": "Half Dry Copra lots undergo stage-tracked intake, moisture logging, and controlled transport to oil mills and secondary drying partners without blending weights or pricing with other copra grades.",
            "characteristics": [
                "Managed independently from Full Dry and Without Sulphur Copra",
                "Supports multi-bag gross-to-net weight calculation with bag tare deduction",
                "Physical moisture-meter logs maintained independently of camera photos",
                "Real-time transport weight reconciliation between loading and unloading",
            ],
            "packaging": "Ventilated woven jute sacks tagged with batch QR traceability labels",
            "image": "/images/half-dry-copra.jpg",
        },
        "without_sulphur_copra": {
            "name": "Without Sulphur Copra",
            "slug": "without-sulphur-copra",
            "division": "Copra",
            "unit_display": "Kilograms / Tonnes / Bags",
            "short_desc": "Natural sulphur-free copra processed and tracked in an isolated ledger for clean-label buyers.",
            "long_desc": "Without Sulphur Copra is handled in a strictly isolated stock and sales channel at Ajai Coconuts to preserve batch purity from grower procurement to customer invoice.",
            "characteristics": [
                "Strictly segregated storage, batch numbering, and pricing schedule",
                "Transparent operational records backed by PostgreSQL audit history",
                "External visual appearance logged without claiming chemical composition from photos",
                "Accurate pricing per kg with tonne and bag equivalent reporting",
            ],
            "packaging": "Clean food-grade-lined sacks and batch-sealed bulk shipments",
            "image": "/images/without-sulphur-copra.jpg",
        },
    },
    "services": [
        {
            "id": "sourcing",
            "badge": "Service 01",
            "title": "Coconut Sourcing",
            "desc": "Direct procurement workflows for Green Coconut and Black Coconut lots sourced from partner plantations and verified grower suppliers.",
            "bullets": [
                "Separate category accounting in pieces with grower payable tracking",
                "Farm-batch QR tag assignment at intake for downstream traceability",
                "Real-time supplier settlement ledgers and balance alerts",
            ],
        },
        {
            "id": "copra_trade",
            "badge": "Service 02",
            "title": "Copra Purchasing & Sales",
            "desc": "Dedicated commercial trading across Full Dry Copra, Half Dry Copra, and Without Sulphur Copra with multi-unit accuracy.",
            "bullets": [
                "Zero mixing across the three copra grades in pricing or inventory",
                "Automated conversions between kilograms, tonnes, and tare-deducted bags",
                "Copra yield estimator and buyer invoicing with PDF/Excel reports",
            ],
        },
        {
            "id": "quality_stock",
            "badge": "Service 03",
            "title": "Quality & Stock Management",
            "desc": "Structured warehouse stock control backed by separate optical CV inspection and physical moisture-meter instruments.",
            "bullets": [
                "Transactional stock validation that strictly prevents negative stock",
                "Separate physical moisture % measurements stored per copra batch",
                "Supplier lead-time replenishment alerts calculated from real consumption",
            ],
        },
        {
            "id": "logistics",
            "badge": "Service 04",
            "title": "Transportation & Logistics",
            "desc": "End-to-end vehicle and driver dispatch operations connecting pickup yards, weighbridge weights, and customer deliveries.",
            "bullets": [
                "Vehicle maintenance reminders, driver assignment, and trip status tracking",
                "Loading vs unloading weight verification with fuel, toll, and maintenance logs",
                "Direct transaction linkage to Coconut or Copra transactions for true net profitability",
            ],
        },
        {
            "id": "analytics",
            "badge": "Service 05",
            "title": "Business Analytics",
            "desc": "Audit-ready accounting and management dashboards covering division revenues, expenses, customer receivables, and P&L statements.",
            "bullets": [
                "Strictly avoids double-counting transport or inter-division charges",
                "Historical late-payment scoring and customer payment reminder logs",
                "Interactive what-if profit simulation and clean CSV/Excel/PDF exports",
            ],
        },
        {
            "id": "ai_intel",
            "badge": "Service 06",
            "title": "AI-Powered Business Intelligence",
            "desc": "Machine learning and computer vision services running directly against authorized PostgreSQL business data.",
            "bullets": [
                "Scikit-learn price and demand forecasting per category with R² transparency",
                "OpenCV surface defect classification alongside anomaly & duplicate detection",
                "Bilingual English & Tamil text/voice assistant grounded in RBAC database queries",
            ],
        },
    ],
}


def _deep_merge(base, overrides):
    result = copy.deepcopy(base)
    if not isinstance(overrides, dict):
        return result
    for k, v in overrides.items():
        if isinstance(v, dict) and isinstance(result.get(k), dict):
            result[k] = _deep_merge(result[k], v)
        elif v is not None:
            result[k] = v
    return result


def get_merged_site_content() -> tuple[dict, WebsiteContent | None]:
    row = WebsiteContent.query.order_by(WebsiteContent.id.asc()).first()
    if not row or not row.content_json:
        return copy.deepcopy(DEFAULT_SITE_CONTENT), row
    try:
        saved = json.loads(row.content_json)
    except Exception:
        saved = {}
    return _deep_merge(DEFAULT_SITE_CONTENT, saved), row


@public_bp.get("/site-content")
def get_site_content():
    """Return full Owner-editable corporate website content merged with defaults."""
    content, row = get_merged_site_content()
    return jsonify({
        "content": content,
        "updated_at": row.updated_at.isoformat() if row and row.updated_at else None,
    })


@public_bp.put("/site-content")
@require_auth(roles=["owner"])
def update_site_content():
    """Owner-only endpoint to edit any section of the public corporate website."""
    data = request.get_json(silent=True) or {}
    payload = data.get("content") if isinstance(data.get("content"), dict) else data
    if not isinstance(payload, dict) or not payload:
        return jsonify({"error": "Website content JSON object is required"}), 400

    current_merged, row = get_merged_site_content()
    merged = _deep_merge(current_merged, payload)

    if not row:
        row = WebsiteContent(content_json=json.dumps(merged, ensure_ascii=False), updated_by=g.current_user.id)
        db.session.add(row)
    else:
        row.content_json = json.dumps(merged, ensure_ascii=False)
        row.updated_by = g.current_user.id

    db.session.flush()
    log_audit("update_website_content", "website_content", row.id, {"sections": list(payload.keys())}, user=g.current_user)
    db.session.commit()
    return jsonify({"content": merged, "updated_at": row.updated_at.isoformat() if row.updated_at else None})


@public_bp.post("/site-content/reset")
@require_auth(roles=["owner"])
def reset_site_content():
    """Owner-only reset of public corporate website content back to defaults."""
    row = WebsiteContent.query.order_by(WebsiteContent.id.asc()).first()
    if row:
        row.content_json = json.dumps(DEFAULT_SITE_CONTENT, ensure_ascii=False)
        row.updated_by = g.current_user.id
    else:
        row = WebsiteContent(content_json=json.dumps(DEFAULT_SITE_CONTENT, ensure_ascii=False), updated_by=g.current_user.id)
        db.session.add(row)
    db.session.flush()
    log_audit("reset_website_content", "website_content", row.id, {}, user=g.current_user)
    db.session.commit()
    return jsonify({"content": copy.deepcopy(DEFAULT_SITE_CONTENT)})


@public_bp.post("/site-media")
@require_auth(roles=["owner"])
def upload_site_media():
    """Owner-only image upload for website hero, sections, or product cards."""
    if "image" not in request.files:
        return jsonify({"error": "Please select an image file"}), 400
    f = request.files["image"]
    raw = f.read()
    if not raw:
        return jsonify({"error": "Uploaded file is empty"}), 400
    if len(raw) > 8 * 1024 * 1024:
        return jsonify({"error": "Image size must be under 8 MB"}), 400

    ext = os.path.splitext(secure_filename(f.filename or "upload.jpg"))[1].lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        ext = ".jpg"

    arr = np.frombuffer(raw, dtype=np.uint8)
    decoded = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if decoded is None:
        return jsonify({"error": "Invalid image file. Upload PNG, JPG, or WEBP."}), 400

    media_dir = os.path.join(current_app.config["UPLOAD_FOLDER"], "site_media")
    os.makedirs(media_dir, exist_ok=True)
    filename = f"{uuid.uuid4().hex[:12]}{ext}"
    with open(os.path.join(media_dir, filename), "wb") as out:
        out.write(raw)

    log_audit("upload_website_media", "website_media", filename, {"size": len(raw)}, user=g.current_user)
    db.session.commit()
    return jsonify({"url": f"/api/public/media/{filename}", "filename": filename}), 201


@public_bp.get("/media/<path:filename>")
def serve_site_media(filename):
    """Serve Owner-uploaded website media securely."""
    safe = secure_filename(filename)
    media_dir = os.path.join(current_app.config["UPLOAD_FOLDER"], "site_media")
    return send_from_directory(media_dir, safe)


@public_bp.get("/catalog")
def get_public_catalog():
    """Return non-confidential product specifications (respecting Owner CMS edits) and live availability flags."""
    site_content, _ = get_merged_site_content()
    cms_products = site_content.get("products", {})

    stocks = {s.category_code: s for s in ProductStock.query.all()}
    active_batches = Batch.query.filter(Batch.remaining_qty > 0).all()
    batch_counts = {}
    for b in active_batches:
        batch_counts[b.category_code] = batch_counts.get(b.category_code, 0) + 1

    vehicles_count = Vehicle.query.count()
    trained_models_count = AIModelRun.query.count()

    products = []
    for code, default_name in ALL_CATEGORIES.items():
        spec = cms_products.get(code) or DEFAULT_SITE_CONTENT["products"][code]
        stock_row = stocks.get(code)
        qty = float(stock_row.current_stock) if stock_row else 0.0
        products.append(
            {
                "category_code": code,
                "name": spec.get("name") or default_name,
                "slug": spec.get("slug") or code.replace("_", "-"),
                "division": spec.get("division") or ("Coconut" if code in COCONUT_CATEGORIES else "Copra"),
                "unit_display": spec.get("unit_display") or "",
                "short_desc": spec.get("short_desc") or "",
                "long_desc": spec.get("long_desc") or "",
                "characteristics": spec.get("characteristics") or [],
                "packaging": spec.get("packaging") or "",
                "image": spec.get("image") or "",
                "in_stock": qty > 0,
                "available_batches_count": batch_counts.get(code, 0),
                "has_active_records": stock_row is not None and qty > 0,
            }
        )

    return jsonify(
        {
            "brand": site_content["brand"].get("brand_name", "Ajai Coconuts"),
            "tagline": site_content["brand"].get("tagline", "Smart Solutions for a Smarter Coconut Business"),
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


@public_bp.delete("/enquiries/<int:enquiry_id>")
@require_auth(permission="manage_parties")
def delete_public_enquiry(enquiry_id):
    """Delete a public enquiry record from the portal."""
    enquiry = db.session.get(PublicEnquiry, enquiry_id)
    if not enquiry:
        return jsonify({"error": "Enquiry not found"}), 404
    log_audit("delete_enquiry", "public_enquiry", enquiry.id, {"email": enquiry.email}, user=g.current_user)
    db.session.delete(enquiry)
    db.session.commit()
    return jsonify({"deleted": True, "id": enquiry_id})

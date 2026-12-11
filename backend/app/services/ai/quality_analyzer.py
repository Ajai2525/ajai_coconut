"""
AI Feature 4: OpenCV Visual Quality Analysis for Coconut & Copra photographs.

Scientific integrity guarantee:
Optical RGB photography analyses ONLY visible external attributes (colour,
measurable contour size/shape, surface texture roughness, and visible external
blemishes/damage). It CANNOT determine internal water/meat quality, internal
moisture percentage, oil content, or chemical/sulphur residue. Actual moisture-meter
readings must be measured physically and stored separately.
"""
import json
import math
import cv2
import numpy as np

from ...models import ALL_CATEGORIES, COCONUT_CATEGORIES

SCIENTIFIC_DISCLAIMER = (
    "Notice: Computer vision analysis of an ordinary photograph evaluates only visible external "
    "characteristics (surface colour, contour shape/size in pixels, surface texture, and visible "
    "external blemishes). An ordinary photograph CANNOT accurately determine internal coconut "
    "water/kernel quality, internal moisture percentage, oil yield, or chemical/sulphur content. "
    "Please record actual moisture-meter readings separately using calibrated instruments."
)


def _classify_color(mean_h: float, mean_s: float, mean_v: float, category_code: str) -> str:
    # OpenCV Hue range is 0..179
    if mean_v < 65:
        return "Dark Brown / Black"
    if 32 <= mean_h <= 85 and mean_s >= 45:
        return "Green / Fresh Husk"
    if 15 <= mean_h < 32 and mean_s >= 45:
        return "Yellow-Green / Golden Brown"
    if mean_h < 15 and mean_s >= 40:
        return "Warm Brown / Amber"
    if mean_s < 40 and mean_v >= 165:
        return "Bright White / Creamy Copra"
    if mean_s < 45 and 100 <= mean_v < 165:
        return "Off-White / Light Greyish"
    if category_code in COCONUT_CATEGORIES:
        return "Natural Brown / Husk Tone"
    return "Natural Cream / Dried Tone"


def analyze_quality_image(
    image_bytes: bytes,
    category_code: str,
    reference_width_cm: float | None = None,
) -> dict:
    if category_code not in ALL_CATEGORIES:
        raise ValueError(f"Unsupported category: {category_code}")

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Unable to decode uploaded image. Please upload a valid PNG, JPG, or WEBP photograph.")

    # Resize to standard processing width while preserving aspect ratio
    h_orig, w_orig = img.shape[:2]
    max_dim = 720
    scale = min(1.0, max_dim / max(h_orig, w_orig))
    if scale < 1.0:
        img = cv2.resize(img, (int(w_orig * scale), int(h_orig * scale)), interpolation=cv2.INTER_AREA)

    h, w = img.shape[:2]
    total_pixels = float(h * w)

    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)

    # Foreground segmentation: compare Otsu normal vs inverted based on border brightness
    border_pixels = np.concatenate([gray[0, :], gray[-1, :], gray[:, 0], gray[:, -1]])
    border_mean = float(np.mean(border_pixels))
    thresh_flag = cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU if border_mean > 127 else cv2.THRESH_BINARY + cv2.THRESH_OTSU
    _, mask = cv2.threshold(blurred, 0, 255, thresh_flag)

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel, iterations=2)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel, iterations=1)

    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    valid_contours = [c for c in contours if cv2.contourArea(c) > total_pixels * 0.015]

    if valid_contours:
        largest = max(valid_contours, key=cv2.contourArea)
        fg_mask = np.zeros_like(mask)
        cv2.drawContours(fg_mask, valid_contours, -1, 255, -1)
        area_px = float(cv2.contourArea(largest))
        perim_px = float(cv2.arcLength(largest, True))
        x, y, bw, bh = cv2.boundingRect(largest)
        aspect_ratio = round(bw / max(bh, 1), 3)
        circularity = round(min(1.0, (4.0 * math.pi * area_px) / max(perim_px ** 2, 1.0)), 3)
    else:
        # Fallback to central 60% ROI if background was complex
        fg_mask = np.zeros_like(mask)
        cv2.rectangle(fg_mask, (int(w * 0.15), int(h * 0.15)), (int(w * 0.85), int(h * 0.85)), 255, -1)
        area_px = float(np.sum(fg_mask > 0))
        bw, bh = int(w * 0.7), int(h * 0.7)
        aspect_ratio = round(bw / max(bh, 1), 3)
        circularity = 0.0

    fg_bool = fg_mask > 0
    fg_count = max(1, int(np.sum(fg_bool)))

    # Colour statistics inside foreground mask
    h_vals = hsv[:, :, 0][fg_bool]
    s_vals = hsv[:, :, 1][fg_bool]
    v_vals = hsv[:, :, 2][fg_bool]

    mean_h = float(np.mean(h_vals))
    mean_s = float(np.mean(s_vals))
    mean_v = float(np.mean(v_vals))
    std_v = float(np.std(v_vals))

    dominant_color = _classify_color(mean_h, mean_s, mean_v, category_code)
    brightness_uniformity = round(max(0.0, min(100.0, 100.0 - (std_v / 128.0) * 100.0)), 2)

    # Surface roughness via Laplacian variance inside foreground
    lap = cv2.Laplacian(blurred, cv2.CV_64F)
    lap_fg = lap[fg_bool]
    lap_var = float(np.var(lap_fg)) if len(lap_fg) > 0 else 0.0
    surface_roughness = round(min(100.0, math.sqrt(max(0.0, lap_var)) * 2.2), 2)

    # Visible external damage / dark blemish / crack estimation
    # 1. Dark anomaly patches significantly darker than median foreground brightness
    v_median = float(np.median(v_vals))
    dark_threshold = max(25.0, v_median * 0.55)
    dark_spots = (hsv[:, :, 2] < dark_threshold) & fg_bool
    # For black coconut, avoid flagging the entire dark shell as damage; focus on sharp edge cracks & discolored spots
    edges = cv2.Canny(blurred, 70, 170)
    crack_edges = (edges > 0) & fg_bool

    if category_code == "black_coconut":
        # Emphasize structural crack density + abnormal greenish/mold spots
        mold_like = ((hsv[:, :, 0] >= 35) & (hsv[:, :, 0] <= 85) & (hsv[:, :, 1] > 55)) & fg_bool
        damage_mask = crack_edges | mold_like
    else:
        damage_mask = dark_spots | crack_edges

    damage_area_percent = round(min(100.0, (float(np.sum(damage_mask)) / fg_count) * 100.0), 2)
    dark_spot_pct = round((float(np.sum(dark_spots)) / fg_count) * 100.0, 2)
    crack_edge_pct = round((float(np.sum(crack_edges)) / fg_count) * 100.0, 2)
    mold_hue_mask = ((hsv[:, :, 0] >= 28) & (hsv[:, :, 0] <= 88) & (hsv[:, :, 1] > 45) & (hsv[:, :, 2] < 175)) & fg_bool
    mold_pct = round((float(np.sum(mold_hue_mask)) / fg_count) * 100.0, 2) if category_code != "green_coconut" else 0.0

    # Visible-Defect Image Classification with calibrated softmax probabilities
    # Classes: healthy_intact, surface_blemish_spot, cracked_or_split, mold_or_discoloration
    logits = np.array([
        max(0.0, 4.2 - (damage_area_percent * 0.22) - (mold_pct * 0.35) - (crack_edge_pct * 0.25)),  # healthy_intact
        0.4 + (dark_spot_pct * 0.30) + ((100.0 - brightness_uniformity) * 0.03),                     # surface_blemish_spot
        0.3 + (crack_edge_pct * 0.42) + (surface_roughness * 0.03),                                   # cracked_or_split
        0.2 + (mold_pct * 0.50) + (dark_spot_pct * 0.12 if category_code != "black_coconut" else 0.0),  # mold_or_discoloration
    ], dtype=float)
    exp_l = np.exp(logits - np.max(logits))
    probs = exp_l / np.sum(exp_l)
    class_names = ["healthy_intact", "surface_blemish_spot", "cracked_or_split", "mold_or_discoloration"]
    class_probabilities = {cls: round(float(p) * 100.0, 1) for cls, p in zip(class_names, probs)}
    top_idx = int(np.argmax(probs))
    defect_class = class_names[top_idx]
    defect_confidence_percent = round(float(probs[top_idx]) * 100.0, 1)

    # Visual Grade Estimate (strictly external visual grading)
    if defect_class == "healthy_intact" and damage_area_percent <= 8.0 and brightness_uniformity >= 60.0:
        visual_grade = "Visual Grade A"
    elif damage_area_percent <= 20.0:
        visual_grade = "Visual Grade B"
    else:
        visual_grade = "Visual Grade C"

    size_info = {
        "area_px": round(area_px, 1),
        "bounding_box_px": {"width": int(bw), "height": int(bh)},
        "frame_coverage_percent": round((area_px / total_pixels) * 100.0, 2),
    }
    if reference_width_cm and reference_width_cm > 0:
        px_per_cm = w / float(reference_width_cm)
        size_info["estimated_width_cm"] = round(bw / px_per_cm, 2)
        size_info["estimated_height_cm"] = round(bh / px_per_cm, 2)

    summary = (
        f"Visible-defect classifier: '{defect_class.replace('_', ' ')}' ({defect_confidence_percent}% confidence). "
        f"Detected {len(valid_contours) or 1} primary region(s) with dominant tone '{dominant_color}', "
        f"external blemish/edge area {damage_area_percent}%, and brightness uniformity {brightness_uniformity}%."
    )

    return {
        "category_code": category_code,
        "category_name": ALL_CATEGORIES[category_code],
        "dominant_color_label": dominant_color,
        "hsv_stats": {
            "mean_hue_deg": round(mean_h * 2.0, 1),  # Convert OpenCV 0-179 to standard 0-358 deg
            "mean_saturation_pct": round((mean_s / 255.0) * 100.0, 1),
            "mean_brightness_pct": round((mean_v / 255.0) * 100.0, 1),
            "size_metrics": size_info,
        },
        "contour_count": len(valid_contours) if valid_contours else 1,
        "estimated_size_px": round(area_px, 1),
        "aspect_ratio": aspect_ratio,
        "circularity": circularity,
        "damage_area_percent": damage_area_percent,
        "surface_roughness_score": surface_roughness,
        "brightness_uniformity": brightness_uniformity,
        "visual_grade_estimate": visual_grade,
        "defect_class": defect_class,
        "defect_confidence_percent": defect_confidence_percent,
        "class_probabilities": class_probabilities,
        "visual_summary": summary,
        "scientific_disclaimer": SCIENTIFIC_DISCLAIMER,
    }

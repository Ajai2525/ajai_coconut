"""Unit conversion, Bag Tare Deduction, and Copra Yield Calculator helpers."""

KG_PER_TONNE = 1000.0


def kg_to_tonnes(kg: float) -> float:
    return round(float(kg) / KG_PER_TONNE, 4)


def tonnes_to_kg(tonnes: float) -> float:
    return round(float(tonnes) * KG_PER_TONNE, 3)


def kg_to_bags(kg: float, bag_weight_kg: float = 50.0) -> float:
    if bag_weight_kg <= 0:
        raise ValueError("Bag weight must be positive")
    return round(float(kg) / float(bag_weight_kg), 2)


def bags_to_kg(bags: float, bag_weight_kg: float = 50.0) -> float:
    if bag_weight_kg <= 0:
        raise ValueError("Bag weight must be positive")
    return round(float(bags) * float(bag_weight_kg), 3)


def smart_weight_calculate(
    value: float,
    unit: str,
    bag_weight_kg: float = 50.0,
    moisture_percent: float | None = None,
    target_moisture_percent: float = 6.0,
    avg_nuts_per_kg_copra: float = 6.5,
    bag_count: int | None = None,
    tare_per_bag_kg: float = 0.0,
    coconut_count: int | None = None,
    avg_copra_grams_per_nut: float = 155.0,
) -> dict:
    """
    Convert between kg, tonnes, bags; deduct bag tare weight from gross weight;
    adjust weight for moisture-meter reading; and estimate dry copra yield from coconut count.
    """
    if value < 0:
        raise ValueError("Weight value cannot be negative")
    if bag_weight_kg <= 0:
        raise ValueError("Bag weight must be greater than zero")
    if tare_per_bag_kg < 0:
        raise ValueError("Bag tare weight cannot be negative")

    unit_norm = (unit or "kg").strip().lower()
    if unit_norm == "kg":
        gross_kg = float(value)
    elif unit_norm in ("tonne", "tonnes", "t", "mt"):
        gross_kg = tonnes_to_kg(value)
    elif unit_norm in ("bag", "bags"):
        gross_kg = bags_to_kg(value, bag_weight_kg)
    else:
        raise ValueError(f"Unsupported unit: {unit}")

    effective_bags = int(bag_count) if bag_count is not None and bag_count > 0 else round(gross_kg / float(bag_weight_kg))
    total_tare_kg = round(effective_bags * float(tare_per_bag_kg), 3) if tare_per_bag_kg > 0 else 0.0
    net_kg = round(max(0.0, gross_kg - total_tare_kg), 3)

    result = {
        "input_value": value,
        "input_unit": unit_norm,
        "gross_kg": round(gross_kg, 3),
        "total_tare_kg": total_tare_kg,
        "tare_per_bag_kg": float(tare_per_bag_kg),
        "kg": net_kg,
        "tonnes": kg_to_tonnes(net_kg),
        "bags": kg_to_bags(net_kg, bag_weight_kg),
        "effective_bag_count": effective_bags,
        "bag_weight_kg": float(bag_weight_kg),
        "estimated_coconuts_needed": round(net_kg * avg_nuts_per_kg_copra, 0),
    }

    if moisture_percent is not None:
        m = max(0.0, min(95.0, float(moisture_percent)))
        t = max(0.0, min(95.0, float(target_moisture_percent)))
        dry_matter_kg = net_kg * ((100.0 - m) / 100.0)
        equivalent_at_target_kg = dry_matter_kg / ((100.0 - t) / 100.0) if t < 100 else 0.0
        result["moisture_adjustment"] = {
            "measured_moisture_percent": m,
            "target_moisture_percent": t,
            "bone_dry_matter_kg": round(dry_matter_kg, 3),
            "equivalent_weight_at_target_kg": round(equivalent_at_target_kg, 3),
            "expected_shrinkage_kg": round(max(net_kg - equivalent_at_target_kg, 0.0), 3),
        }

    if coconut_count is not None and int(coconut_count) > 0:
        nuts = int(coconut_count)
        expected_copra_kg = round((nuts * float(avg_copra_grams_per_nut)) / 1000.0, 2)
        result["copra_yield"] = {
            "coconut_count": nuts,
            "avg_copra_grams_per_nut": float(avg_copra_grams_per_nut),
            "expected_dry_copra_kg": expected_copra_kg,
            "expected_dry_copra_tonnes": kg_to_tonnes(expected_copra_kg),
            "expected_bags": kg_to_bags(expected_copra_kg, bag_weight_kg),
        }

    return result

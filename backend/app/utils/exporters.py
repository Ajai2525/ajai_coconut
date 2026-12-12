"""PDF, Excel (.xlsx), CSV, and QR code export generators for CocoSmart."""
import csv
import io
import qrcode
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill


def generate_qr_png_bytes(payload: str) -> bytes:
    qr = qrcode.QRCode(version=1, box_size=8, border=2)
    qr.add_data(payload)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#14532d", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def generate_invoice_pdf(tx_dict: dict) -> bytes:
    """Generate a clean commercial tax/sale/purchase invoice PDF for Coconut or Copra."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("CocoTitle", parent=styles["Heading1"], textColor=colors.HexColor("#14532d"), fontSize=18)
    sub_style = ParagraphStyle("CocoSub", parent=styles["Normal"], textColor=colors.HexColor("#4b5563"), fontSize=9.5)

    division_label = "COCONUT DIVISION" if tx_dict["division"] == "coconut" else "COPRA DIVISION"
    tx_label = "TAX INVOICE (SALE)" if tx_dict["tx_type"] == "sale" else "PURCHASE VOUCHER"

    elements = [
        Paragraph("Ajai Coconuts Agro Enterprises", title_style),
        Paragraph(f"{division_label} | {tx_label}", sub_style),
        Spacer(1, 8),
    ]

    meta_data = [
        ["Invoice No:", tx_dict.get("invoice_number", "-"), "Date:", tx_dict.get("tx_date", "-")],
        ["Party Name:", tx_dict.get("party_name", "-"), "Payment Status:", (tx_dict.get("payment_status") or "").upper()],
        ["Category:", tx_dict.get("category_name", "-"), "Batch Code:", tx_dict.get("batch_code") or "N/A"],
    ]
    meta_table = Table(meta_data, colWidths=[30 * mm, 60 * mm, 32 * mm, 52 * mm])
    meta_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f0fdf4")),
            ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#1f2937")),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#bbf7d0")),
            ("PADDING", (0, 0), (-1, -1), 6),
        ])
    )
    elements.extend([meta_table, Spacer(1, 14)])

    if tx_dict["division"] == "coconut":
        qty_str = f"{tx_dict.get('quantity_pieces', 0)} Pieces"
        rate_str = f"INR {tx_dict.get('unit_price', 0):,.2f} / pc"
    else:
        qty_str = f"{tx_dict.get('quantity_kg', 0)} kg ({tx_dict.get('quantity_tonnes', 0)} t | {tx_dict.get('bag_count', 0)} bags)"
        rate_str = f"INR {tx_dict.get('price_per_kg', 0):,.2f} / kg"

    items_data = [
        ["Product Category", "Quantity", "Rate", "Subtotal"],
        [tx_dict.get("category_name", "-"), qty_str, rate_str, f"INR {tx_dict.get('subtotal', 0):,.2f}"],
    ]
    if tx_dict.get("moisture_meter_percent") is not None:
        items_data.append(["Measured Moisture", f"{tx_dict['moisture_meter_percent']}%", "Quality Grade", tx_dict.get("quality_grade") or "-"])

    items_table = Table(items_data, colWidths=[52 * mm, 50 * mm, 36 * mm, 36 * mm])
    items_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#14532d")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d1d5db")),
            ("PADDING", (0, 0), (-1, -1), 7),
            ("ALIGN", (3, 1), (3, -1), "RIGHT"),
        ])
    )
    elements.extend([items_table, Spacer(1, 12)])

    totals_data = [
        ["Tax Amount", f"INR {tx_dict.get('tax_amount', 0):,.2f}"],
        ["Discount", f"- INR {tx_dict.get('discount_amount', 0):,.2f}"],
        ["Total Amount", f"INR {tx_dict.get('total_amount', 0):,.2f}"],
        ["Paid Amount", f"INR {tx_dict.get('paid_amount', 0):,.2f}"],
        ["Pending Balance", f"INR {tx_dict.get('pending_amount', 0):,.2f}"],
    ]
    totals_table = Table(totals_data, colWidths=[126 * mm, 48 * mm])
    totals_table.setStyle(
        TableStyle([
            ("ALIGN", (0, 0), (0, -1), "RIGHT"),
            ("ALIGN", (1, 0), (1, -1), "RIGHT"),
            ("FONTNAME", (0, 2), (1, 2), "Helvetica-Bold"),
            ("BACKGROUND", (0, 2), (1, 2), colors.HexColor("#dcfce7")),
            ("FONTSIZE", (0, 0), (-1, -1), 9.5),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#e5e7eb")),
            ("PADDING", (0, 0), (-1, -1), 6),
        ])
    )
    elements.extend([totals_table, Spacer(1, 16)])

    if tx_dict.get("notes"):
        elements.append(Paragraph(f"Notes: {tx_dict['notes']}", sub_style))
    elements.append(Paragraph("Generated by Ajai Coconuts – AI-Powered Coconut & Copra Business Management System", sub_style))

    doc.build(elements)
    return buf.getvalue()


def generate_pnl_pdf(pnl_data: dict) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm, topMargin=16 * mm, bottomMargin=16 * mm)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("ReportTitle", parent=styles["Heading1"], textColor=colors.HexColor("#14532d"), fontSize=16)
    sub_style = ParagraphStyle("ReportSub", parent=styles["Normal"], textColor=colors.HexColor("#4b5563"), fontSize=9)

    period = pnl_data.get("period", {})
    period_str = f"{period.get('start_date') or 'All Time'} to {period.get('end_date') or 'Present'}"
    comb = pnl_data["combined"]

    elements = [
        Paragraph("Ajai Coconuts Financial Profit & Loss Report", title_style),
        Paragraph(f"Period: {period_str} | Currency: INR (No Double-Counting Accounting)", sub_style),
        Spacer(1, 10),
    ]

    summary_rows = [
        ["Metric", "Amount (INR)"],
        ["Coconut Sales Revenue", f"{comb['coconut_revenue']:,.2f}"],
        ["Copra Sales Revenue", f"{comb['copra_revenue']:,.2f}"],
        ["External Transport Revenue", f"{comb['external_transport_revenue']:,.2f}"],
        ["Total Combined Revenue", f"{comb['total_revenue']:,.2f}"],
        ["Cost of Goods Sold (COGS)", f"{comb['total_cogs']:,.2f}"],
        ["Direct & General Operating Expenses", f"{comb['total_direct_and_general_expenses']:,.2f}"],
        ["Transportation Expenses (Trips + Direct)", f"{comb['total_transportation_expenses']:,.2f}"],
        ["Total Expenses & COGS", f"{comb['total_expenses']:,.2f}"],
        ["Net Business Profit", f"{comb['net_profit']:,.2f}"],
        ["Net Profit Margin (%)", f"{comb['profit_margin_percent']:.2f}%"],
    ]
    t1 = Table(summary_rows, colWidths=[115 * mm, 60 * mm])
    t1.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#14532d")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("BACKGROUND", (0, 9), (-1, 9), colors.HexColor("#dcfce7")),
            ("FONTNAME", (0, 9), (-1, 9), "Helvetica-Bold"),
            ("ALIGN", (1, 1), (1, -1), "RIGHT"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d1d5db")),
            ("PADDING", (0, 0), (-1, -1), 6),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
        ])
    )
    elements.extend([t1, Spacer(1, 14)])

    cat_rows = [["Category", "Division", "Sold Qty", "Revenue (INR)", "COGS (INR)", "Gross Profit (INR)"]]
    for c in pnl_data.get("categories", []):
        cat_rows.append([
            c["category_name"],
            c["division"].title(),
            f"{c['sold_qty']} {c['unit']}",
            f"{c['sales_revenue']:,.2f}",
            f"{c['cogs']:,.2f}",
            f"{c['gross_profit']:,.2f}",
        ])
    t2 = Table(cat_rows, colWidths=[44 * mm, 24 * mm, 30 * mm, 27 * mm, 25 * mm, 25 * mm])
    t2.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#166534")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("ALIGN", (3, 1), (-1, -1), "RIGHT"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d1d5db")),
            ("PADDING", (0, 0), (-1, -1), 5),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
        ])
    )
    elements.append(t2)
    doc.build(elements)
    return buf.getvalue()


def generate_excel_report(pnl_data: dict, coconut_rows: list, copra_rows: list, trips: list, stocks: list) -> bytes:
    wb = Workbook()
    header_fill = PatternFill(start_color="14532D", end_color="14532D", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)

    # Sheet 1: P&L Summary
    ws = wb.active
    ws.title = "P&L Summary"
    ws.append(["Metric", "Value (INR)"])
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font
    comb = pnl_data["combined"]
    for label, val in [
        ("Coconut Sales Revenue", comb["coconut_revenue"]),
        ("Copra Sales Revenue", comb["copra_revenue"]),
        ("External Transport Revenue", comb["external_transport_revenue"]),
        ("Total Combined Revenue", comb["total_revenue"]),
        ("Cost of Goods Sold (COGS)", comb["total_cogs"]),
        ("Direct & General Operating Expenses", comb["total_direct_and_general_expenses"]),
        ("Transportation Expenses", comb["total_transportation_expenses"]),
        ("Total Expenses & COGS", comb["total_expenses"]),
        ("Net Profit", comb["net_profit"]),
        ("Profit Margin (%)", comb["profit_margin_percent"]),
    ]:
        ws.append([label, val])

    # Sheet 2: Stock Inventory
    ws_stk = wb.create_sheet("Current Stock")
    ws_stk.append(["Category", "Division", "Current Stock", "Unit", "Tonnes", "Bags", "Avg Cost (INR)", "Stock Value (INR)"])
    for cell in ws_stk[1]:
        cell.fill = header_fill
        cell.font = header_font
    for s in stocks:
        ws_stk.append([
            s["display_name"], s["division"], s["current_stock"], s["base_unit"],
            s.get("current_tonnes") or "", s.get("current_bags") if s.get("current_bags") is not None else "",
            s["avg_cost_price"], s["stock_value"],
        ])

    # Sheet 3: Coconut Transactions
    ws_coco = wb.create_sheet("Coconut Transactions")
    ws_coco.append(["Invoice", "Date", "Type", "Category", "Party", "Pieces", "Unit Price", "Total (INR)", "Paid", "Status"])
    for cell in ws_coco[1]:
        cell.fill = header_fill
        cell.font = header_font
    for r in coconut_rows:
        ws_coco.append([
            r["invoice_number"], r["tx_date"], r["tx_type"], r["category_name"],
            r["party_name"], r["quantity_pieces"], r["unit_price"], r["total_amount"],
            r["paid_amount"], r["payment_status"],
        ])

    # Sheet 4: Copra Transactions
    ws_copra = wb.create_sheet("Copra Transactions")
    ws_copra.append(["Invoice", "Date", "Type", "Category", "Party", "Kg", "Tonnes", "Bags", "Price/Kg", "Moisture %", "Total (INR)", "Paid", "Status"])
    for cell in ws_copra[1]:
        cell.fill = header_fill
        cell.font = header_font
    for r in copra_rows:
        ws_copra.append([
            r["invoice_number"], r["tx_date"], r["tx_type"], r["category_name"],
            r["party_name"], r["quantity_kg"], r["quantity_tonnes"], r["bag_count"],
            r["price_per_kg"], r.get("moisture_meter_percent") or "", r["total_amount"],
            r["paid_amount"], r["payment_status"],
        ])

    # Sheet 5: Trips
    ws_tr = wb.create_sheet("Transportation Trips")
    ws_tr.append(["Trip Code", "Date", "Division", "Vehicle", "Driver", "Pickup", "Delivery", "Load (kg)", "Unload (kg)", "Total Expense (INR)", "Charge (INR)", "Status"])
    for cell in ws_tr[1]:
        cell.fill = header_fill
        cell.font = header_font
    for t in trips:
        ws_tr.append([
            t["trip_code"], t["trip_date"], t["division"], t["vehicle_reg"], t["driver_name"],
            t["pickup_location"], t["delivery_location"], t["loading_weight_kg"], t["unloading_weight_kg"],
            t["total_trip_expense"], t["transport_charge"], t["delivery_status"],
        ])

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def generate_csv_bytes(headers: list[str], rows: list[list]) -> bytes:
    text_buf = io.StringIO()
    writer = csv.writer(text_buf)
    writer.writerow(headers)
    writer.writerows(rows)
    return text_buf.getvalue().encode("utf-8-sig")

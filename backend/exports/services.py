from datetime import datetime, time
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

HEADERS = [
    "Business Name",
    "GST/Registration Number",
    "Customer Name",
    "Phone Number",
    "City",
    "State",
    "Remark",
    "Total Visits",
    "Latest Visit Date",
    "Latest Visit Verdict",
    "Latest Visit Remark",
    "Customer Status",
]
COLUMN_WIDTHS = [30, 24, 26, 18, 18, 24, 40, 13, 18, 22, 40, 22]
VERDICT_LABELS = {"INTERESTED": "Interested", "NOT_INTERESTED": "Not Interested"}
DATE_FORMAT = "DD-MMM-YYYY"


def _created_by(customer) -> str:
    user = customer.created_by
    if not user:
        return ""
    return user.get_full_name().strip() or user.username


def build_customers_workbook(customers) -> bytes:
    """One row per customer, containing ONLY the latest visit (never one row per visit)."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Customers"

    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill("solid", fgColor="0F1729")
    thin = Side(style="thin", color="D9D9D9")

    ws.append(HEADERS)
    for col in range(1, len(HEADERS) + 1):
        cell = ws.cell(row=1, column=col)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(vertical="center", horizontal="left", wrap_text=True)
    ws.row_dimensions[1].height = 24

    for row_index, customer in enumerate(customers, start=2):
        values = [
            customer.business_name,
            customer.gst_number,
            customer.contact_person,
            f"{customer.country_code} {customer.phone_number}",
            customer.city,
            customer.state,
            customer.remark,
            customer.visit_count,
            customer.latest_visit_date,  # real date -> Excel date
            VERDICT_LABELS.get(customer.latest_visit_verdict, ""),
            customer.latest_visit_remark,
            customer.get_customer_status_display(),
        ]
        for col_index, value in enumerate(values, start=1):
            cell = ws.cell(row=row_index, column=col_index, value=value if value != "" else None)
            if isinstance(value, str) and value.startswith("="):
                cell.data_type = "s"  # never let user text become a formula
            cell.border = Border(bottom=thin)
            cell.alignment = Alignment(vertical="top", wrap_text=col_index in (7, 11))
        ws.cell(row=row_index, column=9).number_format = DATE_FORMAT
        ws.cell(row=row_index, column=8).alignment = Alignment(horizontal="center", vertical="top")

    for index, width in enumerate(COLUMN_WIDTHS, start=1):
        ws.column_dimensions[get_column_letter(index)].width = width

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(HEADERS))}{max(ws.max_row, 1)}"

    buffer = BytesIO()
    wb.save(buffer)
    return buffer.getvalue()

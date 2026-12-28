from datetime import date
from io import BytesIO

from django.test import TestCase
from openpyxl import load_workbook
from rest_framework.test import APIClient

from accounts.factories import make_admin, make_customer, make_marketer, visit_payload
from exports.services import HEADERS


class ExportTests(TestCase):
    def setUp(self):
        self.admin = make_admin()
        self.marketer = make_marketer(first_name="Mina", last_name="Shah")
        self.client = APIClient()
        self.client.force_login(self.admin)
        self.url = "/api/customers/export-xlsx/"

    def add_visit(self, customer, **overrides):
        res = self.client.post(f"/api/customers/{customer.id}/visits/", visit_payload(**overrides), format="json")
        assert res.status_code == 201, res.data

    def export(self, ids):
        res = self.client.post(self.url, {"ids": ids}, format="json")
        return res

    def load(self, res):
        return load_workbook(BytesIO(res.content))

    def test_anonymous_blocked(self):
        res = APIClient().post(self.url, {"ids": [1]}, format="json")
        self.assertIn(res.status_code, (401, 403))

    def test_no_selection_returns_clear_error(self):
        for body in ({}, {"ids": []}, {"ids": "x"}):
            res = self.client.post(self.url, body, format="json")
            self.assertEqual(res.status_code, 400)
            self.assertIn("No customers selected", res.data["detail"])

    def test_marketer_blocked_from_export(self):
        customer = make_customer(created_by=self.marketer)
        self.client.force_login(self.marketer)
        res = self.export([customer.id])
        self.assertEqual(res.status_code, 403)

    def test_admin_can_export_real_xlsx(self):
        customer = make_customer(created_by=self.marketer)
        res = self.export([customer.id])
        self.assertEqual(res.status_code, 200)
        self.assertIn("spreadsheetml", res["Content-Type"])
        self.assertIn(".xlsx", res["Content-Disposition"])
        self.assertTrue(res.content.startswith(b"PK"))  # a real zip/xlsx, not a renamed CSV
        ws = self.load(res).active
        self.assertEqual(ws.title, "Customers")
        self.assertEqual([c.value for c in ws[1]], HEADERS)

    def test_only_selected_customers_exported(self):
        a = make_customer(business_name="Alpha")
        make_customer(business_name="Beta")
        ws = self.load(self.export([a.id])).active
        self.assertEqual(ws.max_row, 2)
        self.assertEqual(ws["A2"].value, "Alpha")

    def test_one_row_per_customer_with_only_latest_visit(self):
        customer = make_customer(business_name="Gamma", created_by=self.marketer)
        for day, verdict in [(1, "INTERESTED"), (2, "NOT_INTERESTED"), (3, "INTERESTED"), (4, "INTERESTED"), (5, "NOT_INTERESTED")]:
            self.add_visit(customer, visit_date=f"2026-11-0{day}", verdict=verdict, remark=f"visit {day}")
        ws = self.load(self.export([customer.id])).active
        self.assertEqual(ws.max_row, 2)  # header + exactly one customer row
        row = {h: ws.cell(row=2, column=i + 1).value for i, h in enumerate(HEADERS)}
        self.assertEqual(row["Total Visits"], 5)
        self.assertEqual(row["Latest Visit Verdict"], "Not Interested")
        self.assertEqual(row["Latest Visit Remark"], "visit 5")
        self.assertEqual(row["Customer Status"], "Not a Customer")
        self.assertEqual(row["Phone Number"], "+91 9876543210")
        latest = row["Latest Visit Date"]
        latest = latest.date() if hasattr(latest, "date") else latest
        self.assertEqual(latest, date(2026, 11, 5))
        self.assertEqual(ws.cell(row=2, column=9).number_format, "DD-MMM-YYYY")

    def test_customer_without_visits_has_blank_latest_fields(self):
        customer = make_customer(business_name="Delta")
        ws = self.load(self.export([customer.id])).active
        row = {h: ws.cell(row=2, column=i + 1).value for i, h in enumerate(HEADERS)}
        self.assertEqual(row["Total Visits"], 0)
        self.assertIsNone(row["Latest Visit Date"])
        self.assertIsNone(row["Latest Visit Verdict"])
        self.assertIsNone(row["Latest Visit Remark"])

    def test_sheet_has_filter_frozen_header_bold_and_widths(self):
        customer = make_customer()
        ws = self.load(self.export([customer.id])).active
        self.assertEqual(ws.freeze_panes, "A2")
        self.assertTrue(ws.auto_filter.ref.startswith("A1:L"))
        self.assertTrue(ws["A1"].font.bold)
        self.assertGreater(ws.column_dimensions["A"].width, 10)

    def test_text_starting_with_equals_is_not_a_formula(self):
        customer = make_customer(business_name="=1+1")
        ws = self.load(self.export([customer.id])).active
        self.assertEqual(ws["A2"].data_type, "s")
        self.assertEqual(ws["A2"].value, "=1+1")

    def test_admin_can_export_too(self):
        customer = make_customer()
        self.client.force_login(make_admin())
        self.assertEqual(self.export([customer.id]).status_code, 200)

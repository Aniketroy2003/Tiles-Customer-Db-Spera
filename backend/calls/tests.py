from datetime import date, time
from io import BytesIO

from django.db import IntegrityError, transaction
from django.test import TestCase
from openpyxl import load_workbook
from rest_framework.test import APIClient

from accounts.factories import make_admin, make_customer, make_marketer
from calls.models import CustomerCall
from customers.models import Customer


def call_payload(**overrides):
    data = {
        "call_date": "2026-11-20",
        "call_time": "10:00",
        "verdict": "INTERESTED",
        "remark": "Asked for catalog.",
    }
    data.update(overrides)
    return data


class CallApiTests(TestCase):
    def setUp(self):
        self.admin = make_admin()
        self.marketer = make_marketer()
        self.customer = make_customer(created_by=self.marketer)
        self.client = APIClient()
        self.client.force_login(self.marketer)
        self.url = f"/api/customers/{self.customer.id}/calls/"

    def add(self, **overrides):
        return self.client.post(self.url, call_payload(**overrides), format="json")

    def test_add_call_generates_number_and_updates_summary(self):
        res = self.add()
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["call_number"], 1)
        self.assertEqual(res.data["created_by"], self.marketer.id)
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.call_count, 1)
        self.assertEqual(self.customer.latest_call_verdict, "INTERESTED")
        self.assertEqual(self.customer.latest_call_date, date(2026, 11, 20))

    def test_client_cannot_choose_call_number(self):
        self.add()
        res = self.add(call_number=7)
        self.assertEqual(res.data["call_number"], 2)

    def test_call_limit_is_hundred(self):
        for _ in range(100):
            self.assertEqual(self.add().status_code, 201)
        res = self.add()
        self.assertEqual(res.status_code, 400)
        self.assertIn("maximum", res.data["detail"])
        self.assertEqual(CustomerCall.objects.filter(customer=self.customer).count(), 100)
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.call_count, 100)

    def test_database_blocks_duplicate_and_out_of_range_numbers(self):
        self.add()
        with self.assertRaises(IntegrityError), transaction.atomic():
            CustomerCall.objects.create(
                customer=self.customer, call_number=1, call_date=date(2026, 1, 1),
                call_time=time(9, 0), verdict="INTERESTED",
            )
        with self.assertRaises(IntegrityError), transaction.atomic():
            CustomerCall.objects.create(
                customer=self.customer, call_number=101, call_date=date(2026, 1, 1),
                call_time=time(9, 0), verdict="INTERESTED",
            )

    def test_verdict_validation(self):
        res = self.add(verdict="MAYBE")
        self.assertEqual(res.status_code, 400)
        self.assertIn("verdict", res.data)
        self.assertEqual(self.add(verdict="NOT_INTERESTED").status_code, 201)

    def test_date_and_time_required(self):
        res = self.client.post(self.url, {"verdict": "INTERESTED"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("call_date", res.data)
        self.assertIn("call_time", res.data)

    def test_latest_call_uses_date_and_time_not_creation_order(self):
        self.add(call_date="2026-11-20", call_time="10:00", verdict="INTERESTED")
        self.add(call_date="2026-11-25", call_time="09:00", verdict="NOT_INTERESTED")
        self.add(call_date="2026-11-22", call_time="18:00", verdict="INTERESTED", remark="back-dated")
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.call_count, 3)
        self.assertEqual(self.customer.latest_call_date, date(2026, 11, 25))
        self.assertEqual(self.customer.latest_call_verdict, "NOT_INTERESTED")

    def test_same_day_latest_uses_time(self):
        self.add(call_date="2026-11-20", call_time="08:00", verdict="INTERESTED")
        self.add(call_date="2026-11-20", call_time="17:30", verdict="NOT_INTERESTED")
        self.add(call_date="2026-11-20", call_time="12:00", verdict="INTERESTED")
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.latest_call_time, time(17, 30))
        self.assertEqual(self.customer.latest_call_verdict, "NOT_INTERESTED")

    def test_history_listed_chronologically(self):
        self.add(call_date="2026-11-25", call_time="09:00")
        self.add(call_date="2026-11-20", call_time="09:00")
        res = self.client.get(self.url)
        self.assertEqual([c["call_date"] for c in res.data], ["2026-11-20", "2026-11-25"])

    def test_customer_list_exposes_call_counter_and_latest(self):
        self.add()
        res = self.client.get("/api/customers/")
        row = res.data["results"][0]
        self.assertEqual(row["call_count"], 1)
        self.assertEqual(row["max_calls"], 100)
        self.assertEqual(row["latest_call_verdict"], "INTERESTED")

    def test_marketer_cannot_edit_or_delete_calls(self):
        call_id = self.add().data["id"]
        self.assertEqual(self.client.patch(f"/api/calls/{call_id}/", {"verdict": "NOT_INTERESTED"}, format="json").status_code, 403)
        self.assertEqual(self.client.delete(f"/api/calls/{call_id}/").status_code, 403)
        self.assertTrue(CustomerCall.objects.filter(pk=call_id).exists())

    def test_admin_can_edit_call_and_summary_refreshes(self):
        call_id = self.add().data["id"]
        self.client.force_login(self.admin)
        res = self.client.patch(
            f"/api/calls/{call_id}/", {"verdict": "NOT_INTERESTED", "remark": "changed mind"}, format="json"
        )
        self.assertEqual(res.status_code, 200)
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.latest_call_verdict, "NOT_INTERESTED")
        self.assertEqual(self.customer.latest_call_remark, "changed mind")

    def test_admin_delete_renumbers_and_refreshes(self):
        first = self.add(call_date="2026-11-01").data["id"]
        self.add(call_date="2026-11-02")
        self.add(call_date="2026-11-03", verdict="NOT_INTERESTED")
        self.client.force_login(self.admin)
        self.assertEqual(self.client.delete(f"/api/calls/{first}/").status_code, 204)
        numbers = list(self.customer.calls.order_by("call_number").values_list("call_number", flat=True))
        self.assertEqual(numbers, [1, 2])
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.call_count, 2)
        self.assertEqual(self.add(call_date="2026-11-04").data["call_number"], 3)

    def test_deleting_all_calls_clears_latest(self):
        call_id = self.add().data["id"]
        self.client.force_login(self.admin)
        self.client.delete(f"/api/calls/{call_id}/")
        customer = Customer.objects.get(pk=self.customer.pk)
        self.assertEqual(customer.call_count, 0)
        self.assertIsNone(customer.latest_call_date)
        self.assertEqual(customer.latest_call_verdict, "")

    def test_anonymous_cannot_add_call(self):
        res = APIClient().post(self.url, call_payload(), format="json")
        self.assertIn(res.status_code, (401, 403))

    def test_calls_not_included_in_xlsx_export(self):
        self.add(remark="Secret call remark")
        self.client.force_login(self.admin)
        res = self.client.post("/api/customers/export-xlsx/", {"ids": [self.customer.id]}, format="json")
        self.assertEqual(res.status_code, 200)
        wb = load_workbook(BytesIO(res.content))
        ws = wb.active
        headers = [cell.value for cell in ws[1]]
        self.assertFalse(any("call" in (h or "").lower() for h in headers), headers)

from datetime import date, time

from django.db import IntegrityError, transaction
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.factories import make_admin, make_customer, make_marketer, visit_payload
from customers.models import Customer
from visits.models import CustomerVisit


class VisitApiTests(TestCase):
    def setUp(self):
        self.admin = make_admin()
        self.marketer = make_marketer()
        self.customer = make_customer(created_by=self.marketer)
        self.client = APIClient()
        self.client.force_login(self.marketer)
        self.url = f"/api/customers/{self.customer.id}/visits/"

    def add(self, **overrides):
        return self.client.post(self.url, visit_payload(**overrides), format="json")

    def test_add_visit_generates_number_and_updates_summary(self):
        res = self.add()
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["visit_number"], 1)
        self.assertEqual(res.data["created_by"], self.marketer.id)
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.visit_count, 1)
        self.assertEqual(self.customer.latest_visit_verdict, "INTERESTED")
        self.assertEqual(self.customer.latest_visit_date, date(2026, 11, 20))

    def test_client_cannot_choose_visit_number(self):
        self.add()
        res = self.add(visit_number=7)
        self.assertEqual(res.data["visit_number"], 2)

    def test_visit_limit_is_hundred(self):
        for _ in range(100):
            self.assertEqual(self.add().status_code, 201)
        res = self.add()
        self.assertEqual(res.status_code, 400)
        self.assertIn("maximum", res.data["detail"])
        self.assertEqual(CustomerVisit.objects.filter(customer=self.customer).count(), 100)
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.visit_count, 100)

    def test_database_blocks_duplicate_and_out_of_range_numbers(self):
        self.add()
        with self.assertRaises(IntegrityError), transaction.atomic():
            CustomerVisit.objects.create(
                customer=self.customer, visit_number=1, visit_date=date(2026, 1, 1),
                visit_time=time(9, 0), verdict="INTERESTED",
            )
        with self.assertRaises(IntegrityError), transaction.atomic():
            CustomerVisit.objects.create(
                customer=self.customer, visit_number=101, visit_date=date(2026, 1, 1),
                visit_time=time(9, 0), verdict="INTERESTED",
            )

    def test_verdict_validation(self):
        res = self.add(verdict="MAYBE")
        self.assertEqual(res.status_code, 400)
        self.assertIn("verdict", res.data)
        self.assertEqual(self.add(verdict="NOT_INTERESTED").status_code, 201)

    def test_date_and_time_required(self):
        res = self.client.post(self.url, {"verdict": "INTERESTED"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("visit_date", res.data)
        self.assertIn("visit_time", res.data)

    def test_latest_visit_uses_date_and_time_not_creation_order(self):
        self.add(visit_date="2026-11-20", visit_time="10:00", verdict="INTERESTED")
        self.add(visit_date="2026-11-25", visit_time="09:00", verdict="NOT_INTERESTED")
        # Recorded last, but happened earlier than the 25th:
        self.add(visit_date="2026-11-22", visit_time="18:00", verdict="INTERESTED", remark="back-dated")
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.visit_count, 3)
        self.assertEqual(self.customer.latest_visit_date, date(2026, 11, 25))
        self.assertEqual(self.customer.latest_visit_verdict, "NOT_INTERESTED")

    def test_same_day_latest_uses_time(self):
        self.add(visit_date="2026-11-20", visit_time="08:00", verdict="INTERESTED")
        self.add(visit_date="2026-11-20", visit_time="17:30", verdict="NOT_INTERESTED")
        self.add(visit_date="2026-11-20", visit_time="12:00", verdict="INTERESTED")
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.latest_visit_time, time(17, 30))
        self.assertEqual(self.customer.latest_visit_verdict, "NOT_INTERESTED")

    def test_history_listed_chronologically(self):
        self.add(visit_date="2026-11-25", visit_time="09:00")
        self.add(visit_date="2026-11-20", visit_time="09:00")
        res = self.client.get(self.url)
        self.assertEqual([v["visit_date"] for v in res.data], ["2026-11-20", "2026-11-25"])

    def test_customer_list_exposes_visit_counter_and_latest(self):
        self.add()
        res = self.client.get("/api/customers/")
        row = res.data["results"][0]
        self.assertEqual(row["visit_count"], 1)
        self.assertEqual(row["max_visits"], 100)
        self.assertEqual(row["latest_visit_verdict"], "INTERESTED")

    def test_marketer_cannot_edit_or_delete_visits(self):
        visit_id = self.add().data["id"]
        self.assertEqual(self.client.patch(f"/api/visits/{visit_id}/", {"verdict": "NOT_INTERESTED"}, format="json").status_code, 403)
        self.assertEqual(self.client.delete(f"/api/visits/{visit_id}/").status_code, 403)
        self.assertTrue(CustomerVisit.objects.filter(pk=visit_id).exists())

    def test_admin_can_edit_visit_and_summary_refreshes(self):
        visit_id = self.add().data["id"]
        self.client.force_login(self.admin)
        res = self.client.patch(
            f"/api/visits/{visit_id}/", {"verdict": "NOT_INTERESTED", "remark": "changed mind"}, format="json"
        )
        self.assertEqual(res.status_code, 200)
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.latest_visit_verdict, "NOT_INTERESTED")
        self.assertEqual(self.customer.latest_visit_remark, "changed mind")

    def test_admin_delete_renumbers_and_refreshes(self):
        first = self.add(visit_date="2026-11-01").data["id"]
        self.add(visit_date="2026-11-02")
        self.add(visit_date="2026-11-03", verdict="NOT_INTERESTED")
        self.client.force_login(self.admin)
        self.assertEqual(self.client.delete(f"/api/visits/{first}/").status_code, 204)
        numbers = list(self.customer.visits.order_by("visit_number").values_list("visit_number", flat=True))
        self.assertEqual(numbers, [1, 2])
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.visit_count, 2)
        # a new visit continues the sequence without collision
        self.assertEqual(self.add(visit_date="2026-11-04").data["visit_number"], 3)

    def test_deleting_all_visits_clears_latest(self):
        visit_id = self.add().data["id"]
        self.client.force_login(self.admin)
        self.client.delete(f"/api/visits/{visit_id}/")
        customer = Customer.objects.get(pk=self.customer.pk)
        self.assertEqual(customer.visit_count, 0)
        self.assertIsNone(customer.latest_visit_date)
        self.assertEqual(customer.latest_visit_verdict, "")

    def test_anonymous_cannot_add_visit(self):
        res = APIClient().post(self.url, visit_payload(), format="json")
        self.assertIn(res.status_code, (401, 403))

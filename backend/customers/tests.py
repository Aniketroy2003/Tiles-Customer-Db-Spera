from django.test import TestCase
from rest_framework.test import APIClient

from accounts.factories import customer_payload, make_admin, make_customer, make_marketer
from customers.constants import INDIAN_STATES
from customers.models import Customer


class CustomerApiTests(TestCase):
    def setUp(self):
        self.admin = make_admin()
        self.marketer = make_marketer()
        self.client = APIClient()
        self.client.force_login(self.marketer)

    def test_states_list_covers_states_and_union_territories(self):
        self.assertEqual(len(INDIAN_STATES), 36)

    def test_anonymous_blocked(self):
        res = APIClient().get("/api/customers/")
        self.assertIn(res.status_code, (401, 403))

    def test_marketer_creates_customer_and_created_by_is_set(self):
        res = self.client.post("/api/customers/", customer_payload(), format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["created_by"], self.marketer.id)
        self.assertEqual(res.data["visit_count"], 0)
        self.assertEqual(res.data["max_visits"], 100)

    def test_country_code_defaults_to_91(self):
        payload = customer_payload()
        del payload["country_code"]
        res = self.client.post("/api/customers/", payload, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["country_code"], "+91")

    def test_phone_must_be_exactly_ten_digits_for_india(self):
        for bad in ["12345", "98765432100", "98765abcde", ""]:
            res = self.client.post("/api/customers/", customer_payload(phone_number=bad), format="json")
            self.assertEqual(res.status_code, 400, bad)
            self.assertIn("phone_number", res.data)

    def test_leading_zero_phone_is_preserved(self):
        res = self.client.post("/api/customers/", customer_payload(phone_number="0123456789"), format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Customer.objects.get(pk=res.data["id"]).phone_number, "0123456789")

    def test_gst_is_optional_but_limited_to_20_chars(self):
        ok = self.client.post("/api/customers/", customer_payload(gst_number=""), format="json")
        self.assertEqual(ok.status_code, 201)
        bad = self.client.post("/api/customers/", customer_payload(gst_number="X" * 21), format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertIn("gst_number", bad.data)

    def test_field_length_limits(self):
        self.assertEqual(
            self.client.post("/api/customers/", customer_payload(business_name="B" * 201), format="json").status_code, 400
        )
        self.assertEqual(
            self.client.post("/api/customers/", customer_payload(city="C" * 101), format="json").status_code, 400
        )
        self.assertEqual(
            self.client.post("/api/customers/", customer_payload(contact_person="P" * 201), format="json").status_code, 400
        )

    def test_invalid_state_rejected(self):
        res = self.client.post("/api/customers/", customer_payload(state="Atlantis"), format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("state", res.data)

    def test_required_fields(self):
        res = self.client.post("/api/customers/", {}, format="json")
        self.assertEqual(res.status_code, 400)
        for field in ["business_name", "city", "state", "contact_person", "phone_number"]:
            self.assertIn(field, res.data)

    def test_marketer_can_edit_without_creating_duplicates(self):
        customer = make_customer(created_by=self.admin)
        res = self.client.patch(
            f"/api/customers/{customer.id}/", {"business_name": "Renamed Tiles", "city": "Rajkot"}, format="json"
        )
        self.assertEqual(res.status_code, 200)
        customer.refresh_from_db()
        self.assertEqual(customer.business_name, "Renamed Tiles")
        self.assertEqual(customer.created_by, self.admin)  # creator unchanged by an edit
        self.assertEqual(Customer.objects.count(), 1)

    def test_partial_update_phone_validates_against_stored_country_code(self):
        customer = make_customer()
        res = self.client.patch(f"/api/customers/{customer.id}/", {"phone_number": "123"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_marketer_cannot_delete_customer(self):
        customer = make_customer()
        res = self.client.delete(f"/api/customers/{customer.id}/")
        self.assertEqual(res.status_code, 403)
        self.assertTrue(Customer.objects.filter(pk=customer.pk).exists())

    def test_admin_can_delete_customer(self):
        customer = make_customer()
        self.client.force_login(self.admin)
        res = self.client.delete(f"/api/customers/{customer.id}/")
        self.assertEqual(res.status_code, 204)
        self.assertFalse(Customer.objects.filter(pk=customer.pk).exists())

    def test_admin_and_marketer_see_all_customers(self):
        make_customer(created_by=self.admin, business_name="A")
        make_customer(created_by=self.marketer, business_name="B")
        self.assertEqual(self.client.get("/api/customers/").data["count"], 2)
        self.client.force_login(self.admin)
        self.assertEqual(self.client.get("/api/customers/").data["count"], 2)

    def test_pagination(self):
        for i in range(15):
            make_customer(business_name=f"Biz {i}")
        res = self.client.get("/api/customers/")
        self.assertEqual(res.data["count"], 15)
        self.assertEqual(len(res.data["results"]), 12)
        page2 = self.client.get("/api/customers/?page=2")
        self.assertEqual(len(page2.data["results"]), 3)

    def test_search_across_all_fields(self):
        make_customer(
            business_name="Sunrise Exports", gst_number="GSTSUN123", contact_person="Kavita Rao",
            city="Pune", state="Maharashtra", phone_number="9000000001",
        )
        make_customer(
            business_name="Moon Tiles", gst_number="GSTMOON9", contact_person="Dev Mehta",
            city="Surat", state="Gujarat", phone_number="9000000002",
        )
        cases = {
            "sunrise": 1, "GSTMOON": 1, "kavita": 1, "surat": 1,
            "maharashtra": 1, "9000000002": 1, "9000000": 2, "nomatch": 0,
        }
        for term, expected in cases.items():
            res = self.client.get("/api/customers/", {"search": term})
            self.assertEqual(res.data["count"], expected, term)

    def test_state_and_verdict_filters(self):
        make_customer(business_name="G", state="Gujarat")
        make_customer(business_name="R", state="Rajasthan")
        self.assertEqual(self.client.get("/api/customers/", {"state": "Gujarat"}).data["count"], 1)
        self.assertEqual(self.client.get("/api/customers/", {"verdict": "NONE"}).data["count"], 2)

    def test_customer_status_filter(self):
        make_customer(business_name="A", customer_status="active")
        make_customer(business_name="F", customer_status="former")
        make_customer(business_name="N", customer_status="none")
        self.assertEqual(self.client.get("/api/customers/", {"customer_status": "active"}).data["count"], 1)
        self.assertEqual(self.client.get("/api/customers/", {"customer_status": "former"}).data["count"], 1)
        self.assertEqual(self.client.get("/api/customers/", {"customer_status": "none"}).data["count"], 1)
        self.assertEqual(self.client.get("/api/customers/", {"customer_status": "invalid"}).data["count"], 3)

    def test_salesperson_field_saved_and_searchable(self):
        res = self.client.post(
            "/api/customers/", customer_payload(salesperson="Vikram Shah"), format="json"
        )
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["salesperson"], "Vikram Shah")
        search = self.client.get("/api/customers/", {"search": "vikram"})
        self.assertEqual(search.data["count"], 1)

    def test_customer_images_upload_limit_and_delete(self):
        from io import BytesIO
        from django.core.files.uploadedfile import SimpleUploadedFile
        from PIL import Image

        def make_png(name: str):
            buf = BytesIO()
            Image.new("RGB", (64, 64), (100, 140, 200)).save(buf, format="PNG")
            return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")

        customer = make_customer()
        url = f"/api/customers/{customer.id}/images/"
        res = self.client.post(url, {"images": [make_png(f"img{i}.png") for i in range(5)]}, format="multipart")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(len(res.data), 5)

        over = self.client.post(url, {"images": [make_png("img6.png")]}, format="multipart")
        self.assertEqual(over.status_code, 400)
        self.assertIn("Maximum of 5", over.data["detail"])

        image_id = res.data[0]["id"]
        # Marketer cannot delete images; admin can.
        self.assertEqual(self.client.delete(f"{url}{image_id}/").status_code, 403)
        self.client.force_login(self.admin)
        delete_res = self.client.delete(f"{url}{image_id}/")
        self.assertEqual(delete_res.status_code, 204)
        self.assertEqual(self.client.get(f"/api/customers/{customer.id}/").data["images"].__len__(), 4)

    def test_large_image_optimized_to_max_1mb(self):
        from io import BytesIO
        import os
        from django.core.files.uploadedfile import SimpleUploadedFile
        from PIL import Image
        from customers.constants import MAX_IMAGE_BYTES
        from customers.images import optimize_image_to_max_size

        # Random noise BMP > 1 MB to guarantee optimization kicks in
        raw = os.urandom(2000 * 1000 * 3)
        img = Image.frombytes("RGB", (2000, 1000), raw)
        buf = BytesIO()
        img.save(buf, format="BMP")
        self.assertGreater(len(buf.getvalue()), MAX_IMAGE_BYTES)

        uploaded = SimpleUploadedFile("big.bmp", buf.getvalue(), content_type="image/bmp")
        optimized = optimize_image_to_max_size(uploaded, max_bytes=MAX_IMAGE_BYTES)
        self.assertLessEqual(optimized.size, MAX_IMAGE_BYTES)

    def test_ids_endpoint_returns_all_matching_ids(self):
        for i in range(15):
            make_customer(business_name=f"Match {i}")
        make_customer(business_name="Other")
        res = self.client.get("/api/customers/ids/", {"search": "match"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 15)
        self.assertEqual(len(res.data["ids"]), 15)

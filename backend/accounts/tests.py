from django.test import TestCase
from rest_framework.test import APIClient

from accounts.factories import PASSWORD, make_admin, make_marketer
from accounts.models import Role, User


class AuthTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = make_marketer(first_name="Mina", last_name="Shah")

    def test_login_success_and_me(self):
        res = self.client.post("/api/auth/login/", {"username": "mark1", "password": PASSWORD}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["role"], Role.MARKETER)
        self.assertEqual(res.data["full_name"], "Mina Shah")
        me = self.client.get("/api/auth/me/")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.data["username"], "mark1")

    def test_login_wrong_password(self):
        res = self.client.post("/api/auth/login/", {"username": "mark1", "password": "nope"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_inactive_user_cannot_login(self):
        self.user.is_active = False
        self.user.save()
        res = self.client.post("/api/auth/login/", {"username": "mark1", "password": PASSWORD}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_logout_ends_session(self):
        self.client.post("/api/auth/login/", {"username": "mark1", "password": PASSWORD}, format="json")
        res = self.client.post("/api/auth/logout/")
        self.assertEqual(res.status_code, 204)
        self.assertIn(self.client.get("/api/auth/me/").status_code, (401, 403))

    def test_me_requires_authentication(self):
        self.assertIn(self.client.get("/api/auth/me/").status_code, (401, 403))

    def test_csrf_endpoint_sets_cookie(self):
        res = self.client.get("/api/auth/csrf/")
        self.assertEqual(res.status_code, 200)
        self.assertIn("csrftoken", res.cookies)

    def test_csrf_enforced_for_session_users(self):
        strict = APIClient(enforce_csrf_checks=True)
        strict.force_login(self.user)
        res = strict.post("/api/customers/", {}, format="json")
        self.assertEqual(res.status_code, 403)


class UserManagementTests(TestCase):
    def setUp(self):
        self.admin = make_admin()
        self.marketer = make_marketer()
        self.client = APIClient()

    def test_marketer_gets_403_on_every_user_endpoint(self):
        self.client.force_login(self.marketer)
        self.assertEqual(self.client.get("/api/users/").status_code, 403)
        self.assertEqual(self.client.post("/api/users/", {"username": "x"}, format="json").status_code, 403)
        self.assertEqual(self.client.patch(f"/api/users/{self.admin.id}/", {"role": "MARKETER"}, format="json").status_code, 403)
        self.assertEqual(self.client.delete(f"/api/users/{self.admin.id}/").status_code, 403)
        self.assertEqual(
            self.client.post(f"/api/users/{self.admin.id}/reset-password/", {"password": "Another-Pass-9"}, format="json").status_code,
            403,
        )
        self.assertEqual(self.client.post("/api/users/reorder/", {"ids": [1]}, format="json").status_code, 403)

    def test_anonymous_cannot_list_users(self):
        self.assertIn(self.client.get("/api/users/").status_code, (401, 403))

    def test_admin_creates_user_with_hashed_password(self):
        self.client.force_login(self.admin)
        res = self.client.post(
            "/api/users/",
            {
                "username": "newbie",
                "first_name": "New",
                "last_name": "Bie",
                "email": "n@example.com",
                "role": "MARKETER",
                "position": "Sales Executive",
                "password": "Brand-New-Pass-77",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.data)
        self.assertNotIn("password", res.data)
        user = User.objects.get(username="newbie")
        self.assertNotEqual(user.password, "Brand-New-Pass-77")
        self.assertTrue(user.check_password("Brand-New-Pass-77"))

    def test_password_required_on_create(self):
        self.client.force_login(self.admin)
        res = self.client.post("/api/users/", {"username": "nopass", "role": "MARKETER"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_admin_can_edit_role_and_deactivate_others(self):
        self.client.force_login(self.admin)
        res = self.client.patch(
            f"/api/users/{self.marketer.id}/", {"role": "ADMIN", "position": "Lead"}, format="json"
        )
        self.assertEqual(res.status_code, 200)
        self.marketer.refresh_from_db()
        self.assertEqual(self.marketer.role, Role.ADMIN)
        res = self.client.patch(f"/api/users/{self.marketer.id}/", {"is_active": False}, format="json")
        self.assertEqual(res.status_code, 200)

    def test_cannot_demote_or_deactivate_last_admin(self):
        self.client.force_login(self.admin)
        res = self.client.patch(f"/api/users/{self.admin.id}/", {"role": "MARKETER"}, format="json")
        self.assertEqual(res.status_code, 400)
        res = self.client.patch(f"/api/users/{self.admin.id}/", {"is_active": False}, format="json")
        self.assertEqual(res.status_code, 400)
        self.admin.refresh_from_db()
        self.assertEqual(self.admin.role, Role.ADMIN)
        self.assertTrue(self.admin.is_active)

    def test_can_demote_admin_when_another_admin_exists(self):
        second = make_admin("admin2")
        self.client.force_login(self.admin)
        res = self.client.patch(f"/api/users/{second.id}/", {"role": "MARKETER"}, format="json")
        self.assertEqual(res.status_code, 200)

    def test_cannot_delete_self_or_last_admin(self):
        self.client.force_login(self.admin)
        self.assertEqual(self.client.delete(f"/api/users/{self.admin.id}/").status_code, 400)

    def test_reset_password(self):
        self.client.force_login(self.admin)
        res = self.client.post(
            f"/api/users/{self.marketer.id}/reset-password/", {"password": "Reset-Pass-4567"}, format="json"
        )
        self.assertEqual(res.status_code, 200)
        self.marketer.refresh_from_db()
        self.assertTrue(self.marketer.check_password("Reset-Pass-4567"))

    def test_weak_password_rejected_on_reset(self):
        self.client.force_login(self.admin)
        res = self.client.post(f"/api/users/{self.marketer.id}/reset-password/", {"password": "123"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_reorder_users(self):
        self.client.force_login(self.admin)
        ids = [self.marketer.id, self.admin.id]
        res = self.client.post("/api/users/reorder/", {"ids": ids}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual([u["id"] for u in res.data], ids)
        listing = self.client.get("/api/users/")
        self.assertEqual([u["id"] for u in listing.data], ids)

    def test_reorder_rejects_unknown_ids(self):
        self.client.force_login(self.admin)
        res = self.client.post("/api/users/reorder/", {"ids": [self.admin.id, 99999]}, format="json")
        self.assertEqual(res.status_code, 400)

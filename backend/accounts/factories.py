"""Small helpers shared by the test modules."""
from datetime import date, time

from accounts.models import Role, User
from customers.models import Customer

PASSWORD = "Str0ng-Pass-123"


def make_admin(username="admin1", **kwargs):
    return User.objects.create_user(username=username, password=PASSWORD, role=Role.ADMIN, **kwargs)


def make_marketer(username="mark1", **kwargs):
    return User.objects.create_user(username=username, password=PASSWORD, role=Role.MARKETER, **kwargs)


def customer_payload(**overrides):
    data = {
        "business_name": "Shree Ceramics",
        "gst_number": "24ABCDE1234F1Z5",
        "city": "Morbi",
        "state": "Gujarat",
        "contact_person": "Ramesh Patel",
        "country_code": "+91",
        "phone_number": "9876543210",
        "remark": "Wants vitrified tiles",
    }
    data.update(overrides)
    return data


def make_customer(created_by=None, **overrides):
    payload = customer_payload(**overrides)
    return Customer.objects.create(created_by=created_by, **payload)


def visit_payload(**overrides):
    data = {
        "visit_date": date(2026, 11, 20).isoformat(),
        "visit_time": time(10, 30).isoformat(),
        "verdict": "INTERESTED",
        "remark": "First meeting",
    }
    data.update(overrides)
    return data

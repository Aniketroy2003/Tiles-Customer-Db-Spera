from django.db import transaction
from rest_framework.exceptions import APIException

from customers.constants import MAX_VISITS
from customers.models import Customer

from .models import CustomerVisit


class VisitLimitReached(APIException):
    status_code = 400
    default_detail = f"This customer already has the maximum of {MAX_VISITS} visits."
    default_code = "visit_limit_reached"


def create_visit(customer_id: int, user, data: dict) -> CustomerVisit:
    """
    Create the next visit atomically.

    The customer row is locked (select_for_update; on SQLite the IMMEDIATE transaction
    mode serialises writers), the count is checked, and the number is assigned
    server-side. A unique constraint + check constraint back this up in the database.
    """
    with transaction.atomic():
        customer = Customer.objects.select_for_update().get(pk=customer_id)
        current = customer.visits.count()
        if current >= MAX_VISITS:
            raise VisitLimitReached()
        visit = CustomerVisit.objects.create(
            customer=customer,
            visit_number=current + 1,
            created_by=user,
            **data,
        )
        customer.refresh_visit_summary()
    return visit


def renumber_after_delete(customer: Customer, deleted_number: int) -> None:
    """Close the gap so numbers stay 1..N (ascending order avoids unique collisions)."""
    for visit in customer.visits.filter(visit_number__gt=deleted_number).order_by("visit_number"):
        visit.visit_number -= 1
        visit.save(update_fields=["visit_number"])

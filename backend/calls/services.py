from django.db import transaction
from rest_framework.exceptions import APIException

from customers.constants import MAX_CALLS
from customers.models import Customer

from .models import CustomerCall


class CallLimitReached(APIException):
    status_code = 400
    default_detail = f"This customer already has the maximum of {MAX_CALLS} calls."
    default_code = "call_limit_reached"


def create_call(customer_id: int, user, data: dict) -> CustomerCall:
    """
    Create the next call atomically.

    The customer row is locked (select_for_update; on SQLite the IMMEDIATE transaction
    mode serialises writers), the count is checked, and the number is assigned
    server-side. A unique constraint + check constraint back this up in the database.
    """
    with transaction.atomic():
        customer = Customer.objects.select_for_update().get(pk=customer_id)
        current = customer.calls.count()
        if current >= MAX_CALLS:
            raise CallLimitReached()
        call = CustomerCall.objects.create(
            customer=customer,
            call_number=current + 1,
            created_by=user,
            **data,
        )
        customer.refresh_call_summary()
    return call


def renumber_after_delete(customer: Customer, deleted_number: int) -> None:
    """Close the gap so numbers stay 1..N (ascending order avoids unique collisions)."""
    for call in customer.calls.filter(call_number__gt=deleted_number).order_by("call_number"):
        call.call_number -= 1
        call.save(update_fields=["call_number"])

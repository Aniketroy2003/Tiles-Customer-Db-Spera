from django.db.models import Q

from visits.models import Verdict

from .models import Customer

SEARCH_FIELDS = ["business_name", "gst_number", "contact_person", "salesperson", "city", "state", "phone_number"]
ALLOWED_ORDERING = {
    "business_name", "city", "visit_count", "latest_visit_date", "created_at",
}


def apply_search(queryset, term):
    """Every whitespace-separated token must match at least one searchable field."""
    if not term:
        return queryset
    for token in term.split():
        condition = Q()
        for field in SEARCH_FIELDS:
            condition |= Q(**{f"{field}__icontains": token})
        queryset = queryset.filter(condition)
    return queryset


def apply_filters(queryset, params):
    queryset = apply_search(queryset, (params.get("search") or "").strip())
    state = params.get("state")
    if state:
        queryset = queryset.filter(state=state)
    verdict = params.get("verdict")
    if verdict in Verdict.values:
        queryset = queryset.filter(latest_visit_verdict=verdict)
    elif verdict == "NONE":
        queryset = queryset.filter(visit_count=0)
    customer_status = params.get("customer_status")
    if customer_status in Customer.CustomerStatus.values:
        queryset = queryset.filter(customer_status=customer_status)
    ordering = params.get("ordering")
    if ordering and ordering.lstrip("-") in ALLOWED_ORDERING:
        queryset = queryset.order_by(ordering, "-id")
    return queryset

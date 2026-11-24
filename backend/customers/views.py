from django.db import IntegrityError
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.permissions import IsAdminRole
from visits.serializers import VisitSerializer
from visits.services import create_visit

from .filters import apply_filters
from .models import Customer
from .pagination import CustomerPagination
from .serializers import CustomerSerializer


class CustomerViewSet(viewsets.ModelViewSet):
    """
    Marketers and admins may list / create / view / edit customers.
    Only admins may delete (enforced here, not just in the UI).
    """

    serializer_class = CustomerSerializer
    pagination_class = CustomerPagination
    http_method_names = ["get", "post", "patch", "put", "delete", "head", "options"]

    def get_queryset(self):
        queryset = Customer.objects.select_related("created_by")
        if self.action in {"list", "ids"}:
            queryset = apply_filters(queryset, self.request.query_params)
        return queryset

    def get_permissions(self):
        if self.action == "destroy":
            return [IsAdminRole()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=False, methods=["get"], url_path="ids")
    def ids(self, request):
        """All customer ids matching the current search/filters (for 'select all matching')."""
        ids = list(self.get_queryset().values_list("id", flat=True))
        return Response({"count": len(ids), "ids": ids})

    @action(detail=True, methods=["get", "post"], url_path="visits")
    def customer_visits(self, request, pk=None):
        customer = self.get_object()
        if request.method == "GET":
            visits = customer.visits.select_related("created_by").order_by(
                "visit_date", "visit_time", "id"
            )
            return Response(VisitSerializer(visits, many=True).data)

        serializer = VisitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            visit = create_visit(customer.pk, request.user, serializer.validated_data)
        except IntegrityError:
            return Response(
                {"detail": "Another visit was recorded at the same moment. Please refresh and retry."},
                status=status.HTTP_409_CONFLICT,
            )
        return Response(VisitSerializer(visit).data, status=status.HTTP_201_CREATED)

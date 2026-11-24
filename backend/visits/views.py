from django.db import transaction
from rest_framework import mixins, viewsets

from accounts.permissions import IsAdminRole
from customers.models import Customer

from .models import CustomerVisit
from .serializers import VisitSerializer
from .services import renumber_after_delete


class VisitViewSet(mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    """ADMIN-only edit/delete of individual visit records."""

    queryset = CustomerVisit.objects.select_related("customer", "created_by")
    serializer_class = VisitSerializer
    permission_classes = [IsAdminRole]
    http_method_names = ["patch", "delete", "options"]

    def perform_update(self, serializer):
        with transaction.atomic():
            customer = Customer.objects.select_for_update().get(pk=serializer.instance.customer_id)
            serializer.save()
            customer.refresh_visit_summary()

    def perform_destroy(self, instance):
        with transaction.atomic():
            customer = Customer.objects.select_for_update().get(pk=instance.customer_id)
            number = instance.visit_number
            instance.delete()
            renumber_after_delete(customer, number)
            customer.refresh_visit_summary()

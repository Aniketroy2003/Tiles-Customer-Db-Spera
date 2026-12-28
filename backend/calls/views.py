from django.db import transaction
from rest_framework import mixins, viewsets

from accounts.permissions import IsAdminRole
from customers.models import Customer

from .models import CustomerCall
from .serializers import CallSerializer
from .services import renumber_after_delete


class CallViewSet(mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    """ADMIN-only edit/delete of individual call records."""

    queryset = CustomerCall.objects.select_related("customer", "created_by")
    serializer_class = CallSerializer
    permission_classes = [IsAdminRole]
    http_method_names = ["patch", "delete", "options"]

    def perform_update(self, serializer):
        with transaction.atomic():
            customer = Customer.objects.select_for_update().get(pk=serializer.instance.customer_id)
            serializer.save()
            customer.refresh_call_summary()

    def perform_destroy(self, instance):
        with transaction.atomic():
            customer = Customer.objects.select_for_update().get(pk=instance.customer_id)
            number = instance.call_number
            instance.delete()
            renumber_after_delete(customer, number)
            customer.refresh_call_summary()

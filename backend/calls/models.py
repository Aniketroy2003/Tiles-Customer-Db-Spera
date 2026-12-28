from django.conf import settings
from django.db import models

from customers.constants import MAX_CALLS
from visits.models import Verdict


class CustomerCall(models.Model):
    customer = models.ForeignKey("customers.Customer", on_delete=models.CASCADE, related_name="calls")
    call_number = models.PositiveSmallIntegerField()
    call_date = models.DateField()
    call_time = models.TimeField()
    verdict = models.CharField(max_length=20, choices=Verdict.choices)
    remark = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="calls_recorded",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["call_date", "call_time", "id"]
        constraints = [
            # Database-level guarantees: no duplicate numbers, never more than MAX_CALLS.
            models.UniqueConstraint(fields=["customer", "call_number"], name="uniq_call_number_per_customer"),
            models.CheckConstraint(
                condition=models.Q(call_number__gte=1) & models.Q(call_number__lte=MAX_CALLS),
                name="call_number_between_1_and_max",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.customer_id} call #{self.call_number}"

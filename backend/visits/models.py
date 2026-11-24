from django.conf import settings
from django.db import models

from customers.constants import MAX_VISITS


class Verdict(models.TextChoices):
    INTERESTED = "INTERESTED", "Interested"
    NOT_INTERESTED = "NOT_INTERESTED", "Not Interested"


class CustomerVisit(models.Model):
    customer = models.ForeignKey("customers.Customer", on_delete=models.CASCADE, related_name="visits")
    visit_number = models.PositiveSmallIntegerField()
    visit_date = models.DateField()
    visit_time = models.TimeField()
    verdict = models.CharField(max_length=20, choices=Verdict.choices)
    remark = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="visits_recorded",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["visit_date", "visit_time", "id"]
        constraints = [
            # Database-level guarantees: no duplicate numbers, never more than MAX_VISITS.
            models.UniqueConstraint(fields=["customer", "visit_number"], name="uniq_visit_number_per_customer"),
            models.CheckConstraint(
                condition=models.Q(visit_number__gte=1) & models.Q(visit_number__lte=MAX_VISITS),
                name="visit_number_between_1_and_max",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.customer_id} visit #{self.visit_number}"

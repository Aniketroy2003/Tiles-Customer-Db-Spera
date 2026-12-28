import re

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from .constants import INDIAN_STATE_CHOICES


class Customer(models.Model):
    business_name = models.CharField(max_length=200)
    gst_number = models.CharField("Registration/GST number", max_length=20, blank=True, null=True)
    city = models.CharField(max_length=100,null=True, blank=True)
    state = models.CharField(max_length=50, choices=INDIAN_STATE_CHOICES, null=True, blank=True)
    contact_person = models.CharField("Customer/contact person", max_length=200,null=True, blank=True)
    salesperson = models.CharField(max_length=200, null=True, blank=True)
    country_code = models.CharField(max_length=5, default="+91",null=True, blank=True)
    phone_number = models.CharField(max_length=10,null=True, blank=True)
    remark = models.TextField(blank=True, default="Satisfied with the product")
    # ----------------status-----------------------------------
    class CustomerStatus(models.TextChoices):
        ACTIVE = "active", "Active Customer"
        FORMER = "former", "Former Customer"
        NONE = "none", "Not a Customer"
    customer_status = models.CharField(
        max_length=10,
        choices=CustomerStatus.choices,
        default=CustomerStatus.NONE)
    # -------------------------------------------------------------
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="customers_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Denormalised visit summary, maintained by refresh_visit_summary() inside the
    # same transaction that changes visits. "Latest" = greatest (date, time), not newest row.
    visit_count = models.PositiveSmallIntegerField(default=0, editable=False)
    latest_visit_date = models.DateField(null=True, blank=True, editable=False)
    latest_visit_time = models.TimeField(null=True, blank=True, editable=False)
    latest_visit_verdict = models.CharField(max_length=20, blank=True, editable=False)
    latest_visit_remark = models.TextField(blank=True, editable=False)

    # Denormalised call summary, maintained by refresh_call_summary() inside the
    # same transaction that changes calls. "Latest" = greatest (date, time), not newest row.
    call_count = models.PositiveSmallIntegerField(default=0, editable=False)
    latest_call_date = models.DateField(null=True, blank=True, editable=False)
    latest_call_time = models.TimeField(null=True, blank=True, editable=False)
    latest_call_verdict = models.CharField(max_length=20, blank=True, editable=False)
    latest_call_remark = models.TextField(blank=True, editable=False)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["business_name"], name="cust_business_name_idx"),
            models.Index(fields=["city"], name="cust_city_idx"),
            models.Index(fields=["state"], name="cust_state_idx"),
        ]

    def __str__(self) -> str:
        return self.business_name

    def clean(self):
        super().clean()
        if not re.fullmatch(r"\+\d{1,4}", self.country_code or ""):
            raise ValidationError({"country_code": "Country code must look like +91."})
        if not re.fullmatch(r"\d+", self.phone_number or ""):
            raise ValidationError({"phone_number": "Phone number must contain digits only."})
        if self.country_code == "+91" and len(self.phone_number) != 10:
            raise ValidationError({"phone_number": "Enter exactly 10 digits for an Indian (+91) number."})

    def refresh_visit_summary(self) -> None:
        latest = self.visits.order_by("-visit_date", "-visit_time", "-id").first()
        self.visit_count = self.visits.count()
        self.latest_visit_date = latest.visit_date if latest else None
        self.latest_visit_time = latest.visit_time if latest else None
        self.latest_visit_verdict = latest.verdict if latest else ""
        self.latest_visit_remark = latest.remark if latest else ""
        self.save(
            update_fields=[
                "visit_count",
                "latest_visit_date",
                "latest_visit_time",
                "latest_visit_verdict",
                "latest_visit_remark",
            ]
        )

    def refresh_call_summary(self) -> None:
        latest = self.calls.order_by("-call_date", "-call_time", "-id").first()
        self.call_count = self.calls.count()
        self.latest_call_date = latest.call_date if latest else None
        self.latest_call_time = latest.call_time if latest else None
        self.latest_call_verdict = latest.verdict if latest else ""
        self.latest_call_remark = latest.remark if latest else ""
        self.save(
            update_fields=[
                "call_count",
                "latest_call_date",
                "latest_call_time",
                "latest_call_verdict",
                "latest_call_remark",
            ]
        )


class CustomerImage(models.Model):
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="customer_images/%Y/%m/")
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="customer_images_uploaded",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return f"{self.customer_id} image #{self.pk}"

from django.contrib import admin

from .models import Customer


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ("business_name", "contact_person", "salesperson", "city", "state", "customer_status", "visit_count", "created_by")
    search_fields = ("business_name", "gst_number", "contact_person", "salesperson", "city", "phone_number")

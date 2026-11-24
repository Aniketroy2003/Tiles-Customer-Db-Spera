from django.contrib import admin

from .models import CustomerVisit


@admin.register(CustomerVisit)
class CustomerVisitAdmin(admin.ModelAdmin):
    list_display = ("customer", "visit_number", "visit_date", "visit_time", "verdict", "created_by")
    list_filter = ("verdict",)

from django.contrib import admin

from .models import CustomerCall


@admin.register(CustomerCall)
class CustomerCallAdmin(admin.ModelAdmin):
    list_display = ("customer", "call_number", "call_date", "call_time", "verdict", "created_by")
    list_filter = ("verdict",)

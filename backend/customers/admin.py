from django.contrib import admin

from .models import Customer, CustomerImage


class CustomerImageInline(admin.TabularInline):
    model = CustomerImage
    extra = 0
    readonly_fields = ("uploaded_by", "created_at")


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ("business_name", "contact_person", "salesperson", "city", "state", "customer_status", "visit_count", "created_by")
    search_fields = ("business_name", "gst_number", "contact_person", "salesperson", "city", "phone_number")
    inlines = [CustomerImageInline]


@admin.register(CustomerImage)
class CustomerImageAdmin(admin.ModelAdmin):
    list_display = ("customer", "image", "uploaded_by", "created_at")

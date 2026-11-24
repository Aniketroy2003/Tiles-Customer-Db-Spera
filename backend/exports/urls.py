from django.urls import path

from .views import ExportCustomersXlsxView

urlpatterns = [
    path("customers/export-xlsx/", ExportCustomersXlsxView.as_view(), name="customers-export-xlsx"),
]

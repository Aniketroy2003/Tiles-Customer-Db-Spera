from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from customers.models import Customer

from .services import build_customers_workbook

XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
MAX_EXPORT_ROWS = 10000


class ExportCustomersXlsxView(APIView):
    """POST {"ids": [1, 2, 3]} -> .xlsx with one row per selected customer."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        ids = request.data.get("ids")
        if not isinstance(ids, list) or not ids:
            return Response(
                {"detail": "No customers selected. Select at least one customer to export."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(ids) > MAX_EXPORT_ROWS:
            return Response(
                {"detail": f"You can export at most {MAX_EXPORT_ROWS} customers at a time."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            ids = [int(i) for i in ids]
        except (TypeError, ValueError):
            return Response({"detail": "Invalid customer ids."}, status=status.HTTP_400_BAD_REQUEST)

        customers = Customer.objects.filter(pk__in=ids).select_related("created_by").order_by(
            "business_name", "id"
        )
        content = build_customers_workbook(customers)
        filename = f"TileCRM_Customers_{timezone.localdate():%Y%m%d}.xlsx"
        response = HttpResponse(content, content_type=XLSX_CONTENT_TYPE)
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        response["Access-Control-Expose-Headers"] = "Content-Disposition"
        return response

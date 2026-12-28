from io import BytesIO

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.http import HttpResponse
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from openpyxl import Workbook, load_workbook

from accounts.permissions import IsAdminRole
from calls.serializers import CallSerializer
from calls.services import create_call
from visits.serializers import VisitSerializer
from visits.services import create_visit

from .constants import INDIAN_STATES, MAX_CUSTOMER_IMAGES
from .filters import apply_filters
from .images import optimize_image_to_max_size
from .models import Customer, CustomerImage
from .pagination import CustomerPagination
from .serializers import CustomerImageSerializer, CustomerSerializer


IMPORT_COLUMNS = ["Business Name", "Customer Name", "Phone Number", "City", "State"]


def _cell_text(value):
    if value is None:
        return None
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    value = str(value).strip()
    return value or None


def _normalise_state(value):
    if not value:
        return value
    states = {state.casefold(): state for state in INDIAN_STATES}
    return states.get(value.strip().casefold(), value.strip())


class CustomerViewSet(viewsets.ModelViewSet):
    """
    Marketers and admins may list / create / view / edit customers.
    Only admins may delete.
    """
    serializer_class = CustomerSerializer
    pagination_class = CustomerPagination
    http_method_names = ["get", "post", "patch", "put", "delete", "head", "options"]

    def get_queryset(self):
        queryset = Customer.objects.select_related("created_by").prefetch_related("images__uploaded_by")
        if self.action in {"list", "ids"}:
            queryset = apply_filters(queryset, self.request.query_params)
        return queryset

    def get_permissions(self):
        if self.action in {"destroy", "delete_image"}:
            return [IsAdminRole()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=False, methods=["get"], url_path="ids")
    def ids(self, request):
        ids = list(self.get_queryset().values_list("id", flat=True))
        return Response({"count": len(ids), "ids": ids})

    @action(detail=False, methods=["get"], url_path="bulk-import-template")
    def bulk_import_template(self, request):
        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Customers"
        sheet.append(IMPORT_COLUMNS)
        sheet.freeze_panes = "A2"
        for column, width in zip("ABCDE", [28, 24, 18, 20, 24]):
            sheet.column_dimensions[column].width = width
        output = BytesIO()
        workbook.save(output)
        response = HttpResponse(
            output.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = 'attachment; filename="TileCRM_Customer_Import_Template.xlsx"'
        return response

    @action(
        detail=False, methods=["post"], url_path="bulk-import-preview",
        parser_classes=[MultiPartParser, FormParser],
    )
    def bulk_import_preview(self, request):
        uploaded = request.FILES.get("file")
        if not uploaded:
            return Response({"detail": "Please choose an Excel file."}, status=400)
        if not uploaded.name.lower().endswith(".xlsx"):
            return Response({"detail": "Only .xlsx files are supported."}, status=400)
        if uploaded.size > 10 * 1024 * 1024:
            return Response({"detail": "The file must be 10 MB or smaller."}, status=400)

        try:
            workbook = load_workbook(uploaded, read_only=True, data_only=True)
            sheet = workbook.active
            iterator = sheet.iter_rows(values_only=True)
            headers = next(iterator, None)
            if not headers:
                return Response({"detail": "The worksheet is empty."}, status=400)

            header_map = {
                str(value).strip().casefold(): index
                for index, value in enumerate(headers)
                if value is not None and str(value).strip()
            }
            required = ["business name", "customer name", "phone number", "city", "state"]
            missing = [name for name in required if name not in header_map]
            if missing:
                return Response(
                    {"detail": "Missing column(s): " + ", ".join(missing)},
                    status=400,
                )

            columns = {
                "business_name": "business name",
                "contact_person": "customer name",
                "phone_number": "phone number",
                "city": "city",
                "state": "state",
            }
            results = []
            for excel_row, values in enumerate(iterator, start=2):
                data = {
                    field: _cell_text(values[header_map[column]])
                    if header_map[column] < len(values) else None
                    for field, column in columns.items()
                }
                if not any(data.values()):
                    continue
                data["state"] = _normalise_state(data["state"])
                serializer = self.get_serializer(data=data)
                valid = serializer.is_valid()
                results.append({
                    "row_number": excel_row,
                    "data": data,
                    "valid": valid,
                    "errors": serializer.errors if not valid else {},
                })
            workbook.close()
        except Exception as exc:
            return Response({"detail": f"Could not read this Excel file: {exc}"}, status=400)

        valid_count = sum(row["valid"] for row in results)
        return Response({
            "total": len(results),
            "valid_count": valid_count,
            "invalid_count": len(results) - valid_count,
            "rows": results,
        })

    @action(detail=False, methods=["post"], url_path="bulk-import-confirm")
    def bulk_import_confirm(self, request):
        rows = request.data.get("rows")
        if not isinstance(rows, list) or not rows:
            return Response({"detail": "No customer rows were selected."}, status=400)
        if len(rows) > 2000:
            return Response({"detail": "A maximum of 2,000 rows can be imported at once."}, status=400)

        serializers_to_save = []
        errors = []
        for item in rows:
            row_number = item.get("row_number")
            data = item.get("data", {})
            if not isinstance(data, dict):
                errors.append({"row_number": row_number, "errors": {"detail": "Invalid row data."}})
                continue
            serializer = self.get_serializer(data=data)
            if serializer.is_valid():
                serializers_to_save.append(serializer)
            else:
                errors.append({"row_number": row_number, "errors": serializer.errors})

        if errors:
            return Response(
                {"detail": "Some rows are invalid. Please preview the file again.", "errors": errors},
                status=400,
            )

        try:
            with transaction.atomic():
                for serializer in serializers_to_save:
                    serializer.save(created_by=request.user)
        except IntegrityError:
            return Response(
                {"detail": "A database constraint prevented the import. No records were saved."},
                status=status.HTTP_409_CONFLICT,
            )

        return Response(
            {"created_count": len(serializers_to_save)},
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["get", "post"], url_path="visits")
    def customer_visits(self, request, pk=None):
        customer = self.get_object()
        if request.method == "GET":
            visits = customer.visits.select_related("created_by").order_by(
                "visit_date", "visit_time", "id"
            )
            return Response(VisitSerializer(visits, many=True).data)

        serializer = VisitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            visit = create_visit(customer.pk, request.user, serializer.validated_data)
        except IntegrityError:
            return Response(
                {"detail": "Another visit was recorded at the same moment. Please refresh and retry."},
                status=status.HTTP_409_CONFLICT,
            )
        return Response(VisitSerializer(visit).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get", "post"], url_path="calls")
    def customer_calls(self, request, pk=None):
        customer = self.get_object()
        if request.method == "GET":
            calls = customer.calls.select_related("created_by").order_by(
                "call_date", "call_time", "id"
            )
            return Response(CallSerializer(calls, many=True).data)

        serializer = CallSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            call = create_call(customer.pk, request.user, serializer.validated_data)
        except IntegrityError:
            return Response(
                {"detail": "Another call was recorded at the same moment. Please refresh and retry."},
                status=status.HTTP_409_CONFLICT,
            )
        return Response(CallSerializer(call).data, status=status.HTTP_201_CREATED)

    @action(
        detail=True, methods=["post"], url_path="images",
        parser_classes=[MultiPartParser, FormParser],
    )
    def upload_images(self, request, pk=None):
        customer = self.get_object()
        files = request.FILES.getlist("images") or (
            [request.FILES["image"]] if "image" in request.FILES else []
        )
        if not files:
            return Response({"detail": "Please choose at least one image."}, status=400)

        with transaction.atomic():
            locked = Customer.objects.select_for_update().get(pk=customer.pk)
            existing = locked.images.count()
            if existing + len(files) > MAX_CUSTOMER_IMAGES:
                remaining = max(0, MAX_CUSTOMER_IMAGES - existing)
                return Response(
                    {"detail": f"Maximum of {MAX_CUSTOMER_IMAGES} images per customer. You can upload {remaining} more."},
                    status=400,
                )

            processed_files = []
            for uploaded in files:
                try:
                    processed_files.append(optimize_image_to_max_size(uploaded))
                except ValidationError as exc:
                    return Response({"detail": exc.messages[0]}, status=400)

            created = [
                CustomerImage.objects.create(
                    customer=locked,
                    image=processed,
                    uploaded_by=request.user,
                )
                for processed in processed_files
            ]

        return Response(CustomerImageSerializer(created, many=True).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["delete"], url_path=r"images/(?P<image_id>\d+)")
    def delete_image(self, request, pk=None, image_id=None):
        customer = self.get_object()
        image = customer.images.filter(pk=image_id).first()
        if not image:
            return Response({"detail": "Image not found."}, status=404)
        file_field = image.image
        image.delete()
        if file_field:
            file_field.delete(save=False)
        return Response(status=status.HTTP_204_NO_CONTENT)

# from django.db import IntegrityError
# from rest_framework import status, viewsets
# from rest_framework.decorators import action
# from rest_framework.permissions import IsAuthenticated
# from rest_framework.response import Response

# from accounts.permissions import IsAdminRole
# from visits.serializers import VisitSerializer
# from visits.services import create_visit

# from .filters import apply_filters
# from .models import Customer
# from .pagination import CustomerPagination
# from .serializers import CustomerSerializer


# class CustomerViewSet(viewsets.ModelViewSet):
#     """
#     Marketers and admins may list / create / view / edit customers.
#     Only admins may delete (enforced here, not just in the UI).
#     """

#     serializer_class = CustomerSerializer
#     pagination_class = CustomerPagination
#     http_method_names = ["get", "post", "patch", "put", "delete", "head", "options"]

#     def get_queryset(self):
#         queryset = Customer.objects.select_related("created_by")
#         if self.action in {"list", "ids"}:
#             queryset = apply_filters(queryset, self.request.query_params)
#         return queryset

#     def get_permissions(self):
#         if self.action == "destroy":
#             return [IsAdminRole()]
#         return [IsAuthenticated()]

#     def perform_create(self, serializer):
#         serializer.save(created_by=self.request.user)

#     @action(detail=False, methods=["get"], url_path="ids")
#     def ids(self, request):
#         """All customer ids matching the current search/filters (for 'select all matching')."""
#         ids = list(self.get_queryset().values_list("id", flat=True))
#         return Response({"count": len(ids), "ids": ids})

#     @action(detail=True, methods=["get", "post"], url_path="visits")
#     def customer_visits(self, request, pk=None):
#         customer = self.get_object()
#         if request.method == "GET":
#             visits = customer.visits.select_related("created_by").order_by(
#                 "visit_date", "visit_time", "id"
#             )
#             return Response(VisitSerializer(visits, many=True).data)

#         serializer = VisitSerializer(data=request.data)
#         serializer.is_valid(raise_exception=True)
#         try:
#             visit = create_visit(customer.pk, request.user, serializer.validated_data)
#         except IntegrityError:
#             return Response(
#                 {"detail": "Another visit was recorded at the same moment. Please refresh and retry."},
#                 status=status.HTTP_409_CONFLICT,
#             )
#         return Response(VisitSerializer(visit).data, status=status.HTTP_201_CREATED)

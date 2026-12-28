
import re

from rest_framework import serializers

from .constants import MAX_CALLS, MAX_CUSTOMER_IMAGES, MAX_VISITS
from .models import Customer, CustomerImage


class CustomerImageSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()
    uploaded_by_name = serializers.SerializerMethodField()

    class Meta:
        model = CustomerImage
        fields = ["id", "image", "url", "uploaded_by", "uploaded_by_name", "created_at"]
        read_only_fields = ["id", "uploaded_by", "created_at"]

    def get_url(self, obj) -> str:
        return obj.image.url if obj.image else ""

    def get_uploaded_by_name(self, obj) -> str:
        return obj.uploaded_by.display_name if obj.uploaded_by else ""


class CustomerSerializer(serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()
    max_visits = serializers.SerializerMethodField()
    max_calls = serializers.SerializerMethodField()
    max_images = serializers.SerializerMethodField()
    images = CustomerImageSerializer(many=True, read_only=True)

    customer_status_display = serializers.CharField(
        source="get_customer_status_display",
        read_only=True
    )

    class Meta:
        model = Customer

        fields = [
            "id",
            "business_name",
            "gst_number",
            "city",
            "state",
            "contact_person",
            "salesperson",
            "country_code",
            "phone_number",
            "remark",
            "customer_status",
            "customer_status_display",
            "visit_count",
            "max_visits",
            "latest_visit_date",
            "latest_visit_time",
            "latest_visit_verdict",
            "latest_visit_remark",
            "call_count",
            "max_calls",
            "latest_call_date",
            "latest_call_time",
            "latest_call_verdict",
            "latest_call_remark",
            "images",
            "max_images",
            "created_by",
            "created_by_name",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "visit_count",
            "latest_visit_date",
            "latest_visit_time",
            "latest_visit_verdict",
            "latest_visit_remark",
            "call_count",
            "latest_call_date",
            "latest_call_time",
            "latest_call_verdict",
            "latest_call_remark",
            "images",
            "max_images",
            "created_by",
            "created_at",
            "updated_at",
        ]

        extra_kwargs = {
            "gst_number": {"required": False, "allow_null": True},
            "city": {"required": False, "allow_null": True},
            "state": {"required": False, "allow_null": True},
            "contact_person": {"required": False, "allow_null": True},
            "salesperson": {"required": False, "allow_null": True},
            "country_code": {"required": False, "allow_null": True},
            "phone_number": {"required": False, "allow_null": True},
        }

    def get_created_by_name(self, obj) -> str:
        return obj.created_by.display_name if obj.created_by else ""

    def get_max_visits(self, obj) -> int:
        return MAX_VISITS

    def get_max_calls(self, obj) -> int:
        return MAX_CALLS

    def get_max_images(self, obj) -> int:
        return MAX_CUSTOMER_IMAGES

    def validate_country_code(self, value):
        if value is None or value == "":
            return value

        value = value.strip()

        if not re.fullmatch(r"\+\d{1,4}", value):
            raise serializers.ValidationError(
                "Country code must look like +91."
            )

        return value

    def validate_phone_number(self, value):
        if value is None or value == "":
            return value

        value = value.strip()

        if not re.fullmatch(r"\d+", value):
            raise serializers.ValidationError(
                "Phone number must contain digits only."
            )

        return value

    def validate(self, attrs):
        instance = self.instance

        country_code = attrs.get(
            "country_code",
            instance.country_code if instance else "+91"
        )

        phone = attrs.get(
            "phone_number",
            instance.phone_number if instance else ""
        )

        # Only validate phone number when provided
        if phone:
            if country_code == "+91" and len(phone) != 10:
                raise serializers.ValidationError({
                    "phone_number": (
                        "Enter exactly 10 digits for an Indian (+91) number."
                    )
                })

            if country_code and country_code != "+91" and len(phone) < 4:
                raise serializers.ValidationError({
                    "phone_number": "Phone number is too short."
                })

        return attrs


# import re

# from rest_framework import serializers

# from .constants import MAX_VISITS
# from .models import Customer


# class CustomerSerializer(serializers.ModelSerializer):
#     created_by_name = serializers.SerializerMethodField()
#     max_visits = serializers.SerializerMethodField()
#     customer_status_display = serializers.CharField(
#         source="get_customer_status_display",
#         read_only=True
# )
#     class Meta:
#         model = Customer
#         fields = [
#             "id",
#             "business_name",
#             "gst_number",
#             "city",
#             "state",
#             "contact_person",
#             "country_code",
#             "phone_number",
#             "remark",
#             "customer_status",
#             "customer_status_display",
#             "visit_count",
#             "max_visits",
#             "latest_visit_date",
#             "latest_visit_time",
#             "latest_visit_verdict",
#             "latest_visit_remark",
#             "created_by",
#             "created_by_name",
#             "created_at",
#             "updated_at",
#         ]
#         read_only_fields = [
#             "id",
#             "visit_count",
#             "latest_visit_date",
#             "latest_visit_time",
#             "latest_visit_verdict",
#             "latest_visit_remark",
#             "created_by",
#             "created_at",
#             "updated_at",
#         ]

#     def get_created_by_name(self, obj) -> str:
#         return obj.created_by.display_name if obj.created_by else ""

#     def get_max_visits(self, obj) -> int:
#         return MAX_VISITS

#     def validate_country_code(self, value):
#         value = value.strip()
#         if not re.fullmatch(r"\+\d{1,4}", value):
#             raise serializers.ValidationError("Country code must look like +91.")
#         return value

#     def validate_phone_number(self, value):
#         value = value.strip()
#         if not re.fullmatch(r"\d+", value):
#             raise serializers.ValidationError("Phone number must contain digits only.")
#         return value

#     def validate(self, attrs):
#         instance = self.instance
#         country_code = attrs.get("country_code", instance.country_code if instance else "+91")
#         phone = attrs.get("phone_number", instance.phone_number if instance else "")
#         if "phone_number" in attrs or "country_code" in attrs:
#             if country_code == "+91" and len(phone) != 10:
#                 raise serializers.ValidationError(
#                     {"phone_number": "Enter exactly 10 digits for an Indian (+91) number."}
#                 )
#             if country_code != "+91" and len(phone) < 4:
#                 raise serializers.ValidationError({"phone_number": "Phone number is too short."})
#         return attrs

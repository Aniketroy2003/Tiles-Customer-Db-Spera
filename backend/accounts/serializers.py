from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import Role, User


def another_active_admin_exists(excluding: User) -> bool:
    return (
        User.objects.filter(role=Role.ADMIN, is_active=True).exclude(pk=excluding.pk).exists()
    )


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="display_name", read_only=True)
    password = serializers.CharField(write_only=True, required=False, trim_whitespace=False)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "full_name",
            "email",
            "role",
            "position",
            "is_active",
            "display_order",
            "password",
        ]
        read_only_fields = ["id"]

    def validate_password(self, value):
        validate_password(value, self.instance)
        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError({"password": "Password is required for a new user."})

        instance = self.instance
        if instance is not None and instance.role == Role.ADMIN and instance.is_active:
            new_role = attrs.get("role", instance.role)
            new_active = attrs.get("is_active", instance.is_active)
            if (new_role != Role.ADMIN or not new_active) and not another_active_admin_exists(instance):
                raise serializers.ValidationError(
                    "You cannot demote or deactivate the last active administrator."
                )
        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class MeSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="display_name", read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "first_name", "last_name", "full_name", "email", "role", "position"]


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)


class PasswordResetSerializer(serializers.Serializer):
    password = serializers.CharField(trim_whitespace=False)

    def validate_password(self, value):
        validate_password(value, self.context.get("user"))
        return value


class ReorderSerializer(serializers.Serializer):
    ids = serializers.ListField(child=serializers.IntegerField(), allow_empty=False)

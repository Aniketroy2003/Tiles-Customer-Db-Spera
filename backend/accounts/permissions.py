from rest_framework.permissions import BasePermission

from .models import Role


class IsAdminRole(BasePermission):
    """Only active users whose role is ADMIN."""

    message = "Administrator access is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.role == Role.ADMIN)

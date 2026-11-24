from django.contrib.auth import authenticate, login, logout
from django.db import transaction
from django.db.models import Max
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import Role, User
from .permissions import IsAdminRole
from .serializers import (
    LoginSerializer,
    MeSerializer,
    PasswordResetSerializer,
    ReorderSerializer,
    UserSerializer,
    another_active_admin_exists,
)


class CsrfView(APIView):
    """GET sets the csrftoken cookie so the SPA can send X-CSRFToken."""

    permission_classes = [AllowAny]
    authentication_classes: list = []

    @method_decorator(ensure_csrf_cookie)
    def get(self, request):
        return Response({"csrfToken": get_token(request)})


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes: list = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            request,
            username=serializer.validated_data["username"],
            password=serializer.validated_data["password"],
        )
        if user is None or not user.is_active:
            return Response(
                {"detail": "Invalid username or password."}, status=status.HTTP_400_BAD_REQUEST
            )
        login(request, user)
        return Response(MeSerializer(user).data)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(MeSerializer(request.user).data)


class UserViewSet(viewsets.ModelViewSet):
    """Admin-only user management. Marketers receive 403 on every route."""

    queryset = User.objects.all().order_by("display_order", "username")
    serializer_class = UserSerializer
    permission_classes = [IsAdminRole]
    pagination_class = None

    def perform_create(self, serializer):
        if "display_order" in self.request.data:
            serializer.save()
            return
        current_max = User.objects.aggregate(m=Max("display_order"))["m"] or 0
        serializer.save(display_order=current_max + 1)

    def destroy(self, request, *args, **kwargs):
        user = self.get_object()
        if user.pk == request.user.pk:
            return Response(
                {"detail": "You cannot delete your own account."}, status=status.HTTP_400_BAD_REQUEST
            )
        if user.role == Role.ADMIN and user.is_active and not another_active_admin_exists(user):
            return Response(
                {"detail": "You cannot delete the last active administrator."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=["post"], url_path="reset-password")
    def reset_password(self, request, pk=None):
        user = self.get_object()
        serializer = PasswordResetSerializer(data=request.data, context={"user": user})
        serializer.is_valid(raise_exception=True)
        user.set_password(serializer.validated_data["password"])
        user.save(update_fields=["password"])
        return Response({"detail": "Password updated."})

    @action(detail=False, methods=["post"], url_path="reorder")
    def reorder(self, request):
        serializer = ReorderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ids = serializer.validated_data["ids"]
        if len(set(ids)) != len(ids) or User.objects.filter(pk__in=ids).count() != len(ids):
            return Response({"detail": "Invalid list of user ids."}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            for position, user_id in enumerate(ids, start=1):
                User.objects.filter(pk=user_id).update(display_order=position)
        return Response(UserSerializer(self.get_queryset(), many=True).data)

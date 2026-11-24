from django.contrib.auth.models import AbstractUser
from django.contrib.auth.models import UserManager as DjangoUserManager
from django.db import models


class Role(models.TextChoices):
    ADMIN = "ADMIN", "Administrator"
    MARKETER = "MARKETER", "Marketer"


class UserManager(DjangoUserManager):
    def create_superuser(self, username, email=None, password=None, **extra_fields):
        # `manage.py createsuperuser` always produces an ADMIN-role user.
        extra_fields.setdefault("role", Role.ADMIN)
        return super().create_superuser(username, email, password, **extra_fields)


class User(AbstractUser):
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.MARKETER)
    position = models.CharField(max_length=100, blank=True)
    display_order = models.PositiveIntegerField(default=0)

    objects = UserManager()

    class Meta:
        ordering = ["display_order", "username"]

    @property
    def is_admin_role(self) -> bool:
        return self.role == Role.ADMIN

    @property
    def display_name(self) -> str:
        return self.get_full_name().strip() or self.username

    def __str__(self) -> str:
        return f"{self.display_name} ({self.role})"

import os
from getpass import getpass

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from accounts.models import Role


class Command(BaseCommand):
    help = (
        "Create the first ADMIN user. Credentials come from options, the "
        "TILECRM_ADMIN_USERNAME / TILECRM_ADMIN_PASSWORD environment variables, or a prompt. "
        "Nothing is hardcoded."
    )

    def add_arguments(self, parser):
        parser.add_argument("--username")
        parser.add_argument("--email", default="")
        parser.add_argument("--first-name", default="")
        parser.add_argument("--last-name", default="")
        parser.add_argument("--password", help="Prefer the prompt or environment variable.")
        parser.add_argument("--force", action="store_true", help="Create even if an admin already exists.")

    def handle(self, *args, **options):
        User = get_user_model()
        if not options["force"] and User.objects.filter(role=Role.ADMIN, is_active=True).exists():
            raise CommandError("An active ADMIN already exists. Use --force to create another.")

        username = options["username"] or os.environ.get("TILECRM_ADMIN_USERNAME") or input("Username: ").strip()
        if not username:
            raise CommandError("Username is required.")
        if User.objects.filter(username=username).exists():
            raise CommandError(f"User '{username}' already exists.")

        password = options["password"] or os.environ.get("TILECRM_ADMIN_PASSWORD")
        if not password:
            password = getpass("Password: ")
            if password != getpass("Password (again): "):
                raise CommandError("Passwords do not match.")

        try:
            validate_password(password)
        except ValidationError as exc:
            raise CommandError("; ".join(exc.messages))

        User.objects.create_user(
            username=username,
            email=options["email"],
            password=password,
            first_name=options["first_name"],
            last_name=options["last_name"],
            role=Role.ADMIN,
            is_staff=True,
            is_superuser=True,
            display_order=1,
        )
        self.stdout.write(self.style.SUCCESS(f"ADMIN user '{username}' created."))

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        ("customers", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="CustomerVisit",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("visit_number", models.PositiveSmallIntegerField()),
                ("visit_date", models.DateField()),
                ("visit_time", models.TimeField()),
                (
                    "verdict",
                    models.CharField(
                        choices=[("INTERESTED", "Interested"), ("NOT_INTERESTED", "Not Interested")],
                        max_length=20,
                    ),
                ),
                ("remark", models.TextField(blank=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "created_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="visits_recorded",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "customer",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="visits",
                        to="customers.customer",
                    ),
                ),
            ],
            options={"ordering": ["visit_date", "visit_time", "id"]},
        ),
        migrations.AddConstraint(
            model_name="customervisit",
            constraint=models.UniqueConstraint(
                fields=("customer", "visit_number"), name="uniq_visit_number_per_customer"
            ),
        ),
        migrations.AddConstraint(
            model_name="customervisit",
            constraint=models.CheckConstraint(
                condition=models.Q(("visit_number__gte", 1), ("visit_number__lte", 10)),
                name="visit_number_between_1_and_max",
            ),
        ),
    ]

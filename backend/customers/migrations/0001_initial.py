import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models

STATES = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa",
    "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
    "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
    "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
    "Uttar Pradesh", "Uttarakhand", "West Bengal",
    "Andaman and Nicobar Islands", "Chandigarh",
    "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
    "Ladakh", "Lakshadweep", "Puducherry",
]


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Customer",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("business_name", models.CharField(max_length=200)),
                ("gst_number", models.CharField(blank=True, max_length=20, verbose_name="Registration/GST number")),
                ("city", models.CharField(max_length=100)),
                ("state", models.CharField(choices=[(s, s) for s in STATES], max_length=50)),
                ("contact_person", models.CharField(max_length=200, verbose_name="Customer/contact person")),
                ("country_code", models.CharField(default="+91", max_length=5)),
                ("phone_number", models.CharField(max_length=10)),
                ("remark", models.TextField(blank=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("visit_count", models.PositiveSmallIntegerField(default=0, editable=False)),
                ("latest_visit_date", models.DateField(blank=True, editable=False, null=True)),
                ("latest_visit_time", models.TimeField(blank=True, editable=False, null=True)),
                ("latest_visit_verdict", models.CharField(blank=True, editable=False, max_length=20)),
                ("latest_visit_remark", models.TextField(blank=True, editable=False)),
                (
                    "created_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="customers_created",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={"ordering": ["-created_at", "-id"]},
        ),
        migrations.AddIndex(
            model_name="customer",
            index=models.Index(fields=["business_name"], name="cust_business_name_idx"),
        ),
        migrations.AddIndex(
            model_name="customer",
            index=models.Index(fields=["city"], name="cust_city_idx"),
        ),
        migrations.AddIndex(
            model_name="customer",
            index=models.Index(fields=["state"], name="cust_state_idx"),
        ),
    ]

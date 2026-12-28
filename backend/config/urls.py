from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.auth_urls")),
    # exports must come before the customers router so "export-xlsx" is never read as a customer id
    path("api/", include("exports.urls")),
    path("api/", include("accounts.urls")),
    path("api/", include("customers.urls")),
    path("api/", include("visits.urls")),
    path("api/", include("calls.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# TileCRM

CRM for a tile manufacturing & export business: customer directory, visit log (max 100 visits per customer),
printable A4 customer dossier, XLSX export, and admin-only user management.

**Stack:** Django 5.2 + Django REST Framework (session auth, SQLite) · React 18 + Vite + TypeScript + Tailwind CSS 3 · openpyxl.

```
tilecrm/
├── backend/    Django project (config, accounts, customers, visits, exports)
├── frontend/   React + Vite + TypeScript SPA
└── README.md
```

## Roles

| Capability | ADMIN | MARKETER |
|---|:-:|:-:|
| View/search customers, create, edit, add visits, print, export XLSX | yes | yes |
| Delete customers | yes | **no (403)** |
| Edit / delete visit records | yes | **no (403)** |
| User management (create, edit, roles, activate, reset password, order) | yes | **no (403)** |

All rules are enforced in the Django API (`accounts/permissions.py`, `customers/views.py`, `visits/views.py`);
the React app only hides buttons for convenience.

## Windows 11 setup (PowerShell)

Requirements: Python 3.11+ and Node.js 20+ (check with `python --version`, `node --version`).

### 1. Backend

```powershell
cd tilecrm\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1          # if blocked: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
pip install -r requirements.txt

Copy-Item .env.example .env
# Generate a secret key and paste it into .env as DJANGO_SECRET_KEY:
python -c "from django.core.management.utils import get_random_secret_key as k; print(k())"

python manage.py migrate
python manage.py create_initial_admin     # prompts for username + password (nothing is hardcoded)
python manage.py runserver                # http://127.0.0.1:8000
```

`python manage.py createsuperuser` also works and produces an ADMIN-role user.
If `python manage.py makemigrations --check` ever reports changes (the initial migrations were written by hand),
run `python manage.py makemigrations` and commit the result.

Run the backend tests:

```powershell
python manage.py test
```

### 2. Frontend (second PowerShell window)

```powershell
cd tilecrm\frontend
npm install
npm run dev                               # http://localhost:5173
```

Open http://localhost:5173 and sign in with the admin you created. In development Vite proxies `/api` to
`127.0.0.1:8000`, so the browser sees one origin (cookies + CSRF work, no CORS needed).

```powershell
npm test            # Vitest component tests
npm run typecheck   # tsc --noEmit
npm run build       # production bundle in frontend/dist
```

## Features and where they live

- **Customer directory** – `frontend/src/pages/Dashboard.tsx`. Server-side search (business, GST, contact, city, state, phone),
  state/verdict filters, pagination (12/page), cards with visit counter, latest visit date/verdict.
- **Selection + export** – checkbox per card, "Select this page", "Select all N matching" (calls `GET /api/customers/ids/` with the
  current search/filters), selection kept across pages. `POST /api/customers/export-xlsx/` with `{"ids":[…]}` builds a real `.xlsx`
  with openpyxl: bold header, filters, frozen header row, column widths, real Excel dates, **one row per customer with only the latest visit**.
- **Visits** – `POST /api/customers/{id}/visits/`. Visit number is generated server-side. The 100-visit limit is enforced by a row lock
  inside a transaction (SQLite uses `IMMEDIATE` transactions), plus database constraints (`UNIQUE(customer, visit_number)` and
  `CHECK(visit_number BETWEEN 1 AND 100)`), so simultaneous requests cannot exceed 100. "Latest visit" is the greatest (date, time), not the newest row.
  When an admin deletes a visit the remaining visits are renumbered 1..N.
- **Printing** – "Print Customer" on the details page calls `window.print()`. `PrintCustomer.tsx` is hidden on screen and is the only
  thing shown in `@media print`; header, buttons and modals are hidden; `@page` is A4.
- **Users** – `/users` (admin only): create/edit, role, position, activate/deactivate, reset password, order (up/down arrows → `POST /api/users/reorder/`).
  The last active admin cannot be demoted, deactivated or deleted; admins cannot delete themselves.

## API summary

| Method & path | Who |
|---|---|
| `GET /api/auth/csrf/`, `POST /api/auth/login/`, `POST /api/auth/logout/`, `GET /api/auth/me/` | login: anyone; others: signed in |
| `GET/POST /api/customers/`, `GET/PATCH/PUT /api/customers/{id}/`, `GET /api/customers/ids/` | ADMIN, MARKETER |
| `DELETE /api/customers/{id}/` | ADMIN |
| `GET/POST /api/customers/{id}/visits/` | ADMIN, MARKETER |
| `PATCH/DELETE /api/visits/{id}/` | ADMIN |
| `POST /api/customers/export-xlsx/` | ADMIN, MARKETER |
| `/api/users/…` (list, create, patch, delete, `reset-password/`, `reorder/`) | ADMIN |

List query params: `search`, `state`, `verdict` (`INTERESTED`, `NOT_INTERESTED`, `NONE`), `ordering`, `page`, `page_size`.

## Security notes

CSRF protection and session cookies are on (the SPA reads the `csrftoken` cookie and sends `X-CSRFToken`); passwords use Django's PBKDF2
hasher and password validators; login is throttled (30/min); no credentials are in the code. For production set `DJANGO_DEBUG=False`,
a real `DJANGO_SECRET_KEY`, your host in `DJANGO_ALLOWED_HOSTS` / `CSRF_TRUSTED_ORIGINS`, `SECURE_COOKIES=True`, serve over HTTPS and
serve `frontend/dist` from a web server that also proxies `/api`.

## Switching to PostgreSQL later

`pip install "psycopg[binary]"`, then set `DATABASE_URL=postgres://user:password@host:5432/tilecrm` in `backend/.env` and run `python manage.py migrate`.
No code changes are needed.

## Known limitations

- Search matches the stored 10-digit phone number, not the country code.
- Visit date/time is stored as entered (no time zone conversion); the server time zone is Asia/Kolkata.
- XLSX export is limited to 10,000 customers per request.

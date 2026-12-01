# Sunny Taxi Services — Premium Intercity Taxi Booking Platform

Production-oriented, mobile-first intercity shared cab booking platform connecting **Gopalganj, Siwan, and Patna (Bihar)** with full Admin Operations Console and Driver Partner Portal.

---

## Architecture & Tech Stack

- **Frontend (`/frontend`)**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Axios, Lucide Icons, Framer Motion, `qrcode.react`.
- **Backend (`/backend`)**: Laravel 12 (PHP 8.2+), Laravel Sanctum (Token + RBAC), `barryvdh/laravel-dompdf` (PDF E-Tickets & Financial Reports), `chillerlan/php-qrcode` (QR verification codes).
- **Database**: MySQL (`cabflow`) with normalized relational schema, row-level locking (`lockForUpdate`), unique seat reservation constraints (`schedule_seats`), and full audit logging.

---

## Initial Seeded Routes & Service Configuration

1. **Morning Express — Gopalganj / Siwan to Patna** (`05:00 AM`, starting ₹499/seat)
   - Stops: Jamunha Petrol Pump → Line Bazar → Mirganj → Siwan → Patna Gandhi Maidan
2. **Afternoon Return — Patna to Gopalganj / Siwan** (`03:00 PM`, starting ₹499/seat)
   - Stops: Patna Gandhi Maidan → R Block → Siwan → Mirganj → Line Bazar → Jamunha Petrol Pump

> All routes, intermediate stops, fares, timings, vehicle seating layouts, and policies are database-driven and editable from the **Admin Dashboard** without changing code.

---

## Demo & Seeded Accounts

| Role | Identifier (Email / Mobile) | Password | Portal URL |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@cabflow.in` / `9006066877` | `Password@123` | `/admin/login` |
| **Dispatcher** | `dispatch@cabflow.in` / `9006066878` | `Password@123` | `/admin/login` |
| **Driver 1** | `9835011223` / `driver1@cabflow.in` | `Password@123` | `/driver/login` |
| **Driver 2** | `9835022334` / `driver2@cabflow.in` | `Password@123` | `/driver/login` |
| **Customer** | `9876543210` / `ankit@example.com` | `Password@123` | `/login` |

Active Promo Codes for Testing:
- `BIHAR50` — Flat ₹50 discount
- `FAMILY10` — 10% discount on 3+ seats

---

## Setup & Installation

### 1. MySQL Database Setup
Ensure MySQL is running on `127.0.0.1:3306` and create the database:
```sql
CREATE DATABASE IF NOT EXISTS cabflow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Backend Setup (`backend/`)
```bash
cd backend
composer install
cp .env.example .env   # or configure existing .env
php artisan key:generate
php artisan migrate:fresh --seed
php artisan serve --host=127.0.0.1 --port=8000
```

### 3. Frontend Setup (`frontend/`)
```bash
cd frontend
npm install
npm run dev -- --port 5173
```
Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`. For separate domain deployment, set `VITE_API_BASE_URL=https://api.yourdomain.com/api`.

---

## Environment Configuration (`backend/.env`)

```env
APP_URL=http://127.0.0.1:8000
FRONTEND_URL=http://localhost:5173

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=cabflow
DB_USERNAME=root
DB_PASSWORD=

# Razorpay Payment Gateway
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=

# WhatsApp Business Cloud API
WHATSAPP_API_URL=https://graph.facebook.com/v19.0
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=

# SMS OTP Gateway
SMS_PROVIDER=
SMS_API_KEY=
SMS_SENDER_ID=CABFLW

# Google Maps API
GOOGLE_MAPS_API_KEY=

# Seat Lock Window (minutes)
SEAT_HOLD_MINUTES=5
```

> **Note on External Gateways**: Razorpay payments, WhatsApp Business notifications, and SMS OTPs never fake successful external delivery when credentials are empty. Unconfigured notification attempts are logged as `requires_config`, and Razorpay order creation returns HTTP 503 with clear instructions until valid `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` values are configured. "Pay Cash to Driver" works out-of-the-box when enabled in Admin Settings.

---

## API Documentation Summary

### Public Endpoints
- `GET /api/meta` — Active routes, stops, reviews, settings, integration flags
- `GET /api/trips/search?from=&to=&date=&passengers=` — Available scheduled trips with live seat counts
- `GET /api/trips/{id}` & `GET /api/trips/{id}/seats` — Trip details & live seat map
- `POST /api/trips/{id}/seats/lock` — Atomic transaction lock (`lockForUpdate`) for 5 minutes
- `POST /api/pricing/quote` — Stop-pair + promo + tax calculation
- `POST /api/bookings` — Create booking (guest or logged-in)
- `POST /api/bookings/lookup` — PNR + verified mobile lookup
- `GET /api/bookings/{idOrPnr}/ticket-pdf` — Stream branded PDF ticket with QR code
- `POST /api/bookings/{id}/razorpay/order` & `POST /api/bookings/{id}/razorpay/verify` — Razorpay order & HMAC-SHA256 verification
- `POST /api/webhooks/razorpay` — Webhook handler (`X-Razorpay-Signature` verified)
- `POST /api/bookings/{id}/cancel` — Cancellation eligibility check, seat release, and refund initiation

### Auth & Customer Portal (`auth:sanctum`)
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/otp/send`, `POST /api/auth/otp/verify`, `POST /api/auth/password/reset`
- `GET /api/customer/dashboard`, `/api/customer/bookings`, `/api/customer/payments`, `/api/customer/saved-passengers`, `PUT /api/customer/profile`

### Driver Portal (`role:driver`)
- `GET /api/driver/dashboard`, `/api/driver/trips`, `/api/driver/trips/{id}`
- `POST /api/driver/trips/{id}/verify-qr` — Verify QR token or PNR and mark passenger boarded
- `PATCH /api/driver/trips/{scheduleId}/passengers/{passengerId}` — Mark `boarded` or `no_show` + collect cash
- `PATCH /api/driver/trips/{id}/status` — Enforce `scheduled -> boarding -> started -> completed`
- `POST /api/driver/trips/{id}/issues` — Report delay or trip issue

### Admin & Dispatcher Console (`role:admin,dispatcher`)
- `GET /api/admin/overview` — KPIs + 14-day, 6-month, route, and payment charts
- `GET /api/admin/reports`, `/api/admin/reports/export-csv`, `/api/admin/reports/export-pdf`
- CRUD `/api/admin/routes`, `/api/admin/schedules`, `/api/admin/vehicles`, `/api/admin/drivers`
- `/api/admin/bookings`, `/api/admin/payments`, `/api/admin/refunds`, `/api/admin/customers`, `/api/admin/pricing-rules`, `/api/admin/settings`

---

## Testing & Verification

Run backend feature and workflow tests:
```bash
cd backend
php artisan test
```

Build and typecheck frontend:
```bash
cd frontend
npm run build
```

---

## Production Deployment Checklist

1. Set `APP_ENV=production`, `APP_DEBUG=false`, and configure HTTPS `APP_URL`.
2. Configure MySQL backups (`mysqldump` daily cron) and Laravel scheduler (`php artisan schedule:run`) if running queue workers.
3. Add live Razorpay keys + webhook URL (`https://your-domain.com/api/webhooks/razorpay`).
4. Configure SMTP mail (`MAIL_MAILER=smtp`), WhatsApp Cloud API token, and SMS OTP provider keys.
5. Build `frontend/` (`npm run build`) and serve `frontend/dist` behind Nginx/Apache with SPA fallback (`try_files $uri /index.html;`) and reverse proxy `/api` to PHP-FPM/Laravel.

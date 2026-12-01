# Deploying Sunny Taxi Services from GitHub to Hostinger

Repository: `https://github.com/ASRathore0/Cab-Flow.git`

---

## Step 1: Push Your Code to GitHub

Run these commands inside `c:\Sampp\htdocs\CAB Flow` (after verifying `git status`):

```powershell
git init
git add .
git commit -m "Initial production release - Sunny Taxi Services"
git branch -M main
git remote add origin https://github.com/ASRathore0/Cab-Flow.git
git push -u origin main
```

---

## Step 2: Create MySQL Database on Hostinger hPanel

1. Log in to **Hostinger hPanel** → **Databases** → **Management**.
2. Create a new MySQL database and user (for example `u123456789_cabflow` and `u123456789_admin`).
3. Note down the **Database Name**, **Username**, and **Password**.
4. Under **Advanced** → **PHP Configuration**, verify PHP is set to **PHP 8.2** (or 8.3).

---

## Step 3: Choose Your Deployment Method on Hostinger

### Method A — Automatic GitHub Actions Build + Deploy (Recommended)

This builds React (`npm run build`), installs Composer (`--no-dev`), bundles the SPA inside `backend/public/`, and uploads cleanly to Hostinger on every `git push origin main`.

1. In Hostinger hPanel → **Files** → **FTP Accounts**, copy your FTP Hostname (e.g. `ftp.yourdomain.com` or server IP), FTP Username, and FTP Password.
2. In your GitHub repo (`ASRathore0/Cab-Flow`) → **Settings** → **Secrets and variables** → **Actions**, add these **Repository Secrets**:
   - `HOSTINGER_FTP_SERVER`: your Hostinger FTP host
   - `HOSTINGER_FTP_USERNAME`: your Hostinger FTP username
   - `HOSTINGER_FTP_PASSWORD`: your Hostinger FTP password
   - `HOSTINGER_SERVER_DIR`: `/public_html/` (or `/domains/yourdomain.com/public_html/` depending on your FTP root)
3. Push to `main` (or run **Actions → Deploy Sunny Taxi Services to Hostinger → Run workflow**).
4. In Hostinger **File Manager** (inside `public_html/backend/`), copy `.env.example` to `.env` and fill in:
   - `APP_URL=https://yourdomain.com`
   - `FRONTEND_URL=https://yourdomain.com`
   - `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`
   - Razorpay / WhatsApp / SMTP keys (when ready)
5. Open Hostinger **SSH Access** (or Terminal) and run once:
   ```bash
   cd ~/domains/yourdomain.com/public_html/backend
   php artisan key:generate --force
   php artisan migrate --force
   php artisan db:seed --class=CabFlowSeeder --force
   php artisan config:cache
   php artisan route:cache
   ```

---

### Method B — Hostinger hPanel Git + SSH (Direct Pull)

If your Hostinger plan includes SSH + Node.js:

1. In Hostinger hPanel → **Advanced** → **Git**, connect `https://github.com/ASRathore0/Cab-Flow.git` (branch `main`) to `public_html`.
   - If the repository is private, add Hostinger's generated SSH key to GitHub **Deploy Keys**.
2. SSH into Hostinger and run:
   ```bash
   cd ~/domains/yourdomain.com/public_html
   chmod +x deploy-hostinger.sh
   ./deploy-hostinger.sh
   ```
3. Edit `backend/.env` with your Hostinger MySQL credentials and `APP_URL`, then run:
   ```bash
   cd backend
   php artisan migrate --force
   php artisan db:seed --class=CabFlowSeeder --force
   php artisan config:cache && php artisan route:cache
   ```

---

## Step 4: Verify Production Deployment

1. Visit `https://yourdomain.com` — landing page loads with hero video, routes, and AC fleet pricing.
2. Visit `https://yourdomain.com/api/health` — returns `{"status":"ok","service":"Sunny Taxi Services API"}`.
3. Sign in to Admin at `https://yourdomain.com/admin/login` (`admin@cabflow.in` / `Password@123`) and **immediately change the admin password** or update settings in `/admin/settings`.

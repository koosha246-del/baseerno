# ✅ چک‌لیست Production — آموزشگاه زبان بصیر

میزبان انتخابی: **Railway (Docker)** · برند رسمی: **آموزشگاه زبان بصیر** (Basir Language Academy)

---

## ۱) Secrets و Environment Variables

تولید خودکار:

```bash
node scripts/generate-secrets.mjs   # خروجی → ترمینال + .env.secrets
```

در Railway برای سرویس `app` و `worker` این متغیرها را ست کن:

| متغیر | الزام | توضیح |
|-------|-------|-------|
| `JWT_SECRET` | 🔴 اجباری | ≥32 کاراکتر — از اسکریپت بالا |
| `PAYMENT_SIGNATURE_SECRET` | 🔴 اجباری | ≥16 کاراکتر — امضای callback درگاه |
| `CRON_SECRET` | 🔴 اجباری | توکن Bearer برای `/api/cron/*` |
| `DATABASE_URL` | 🔴 اجباری | از پلاگین Postgres Railway (اگر pooled بود، `DIRECT_URL` جدا بده) |
| `NEXT_PUBLIC_SITE_URL` | 🔴 اجباری | مثلا `https://baseerno.ir` |
| `RESEND_API_KEY` | 🟡 مهم | بدون آن ایمیل صف می‌شود ولی ارسال نمی‌شود |
| `ZARINPAL_MERCHANT_ID` | 🟡 پرداخت | بدون آن checkout فقط حالت شبیه‌سازی dev |
| `ZARINPAL_SANDBOX=false` | 🟡 پرداخت واقعی | |
| `SENTRY_DSN` | 🟢 مانیتورینگ | بخش ۵ |
| `REDIS_URL` | 🟢 پیشنهادی | rate-limit و کش بین دو instance |
| `SEARCH_HOST` / `SEARCH_API_KEY` | 🟢 اختیاری | اگر Meilisearch اضافه کردی |
| `AI_API_KEY` / `AI_MODEL` | 🟢 اختیاری | تور هوش مصنوعی واقعی |
| `EMAIL_FROM` | 🟢 اختیاری | پیش‌فرض: `آموزشگاه زبان بصیر <noreply@baseerno.ir>` |

> هرگز `DEMO_MODE=true` در production — گارد env جلوی آن را می‌گیرد ولی مطمئن شو.

---

## ۲) دیپلوی روی Railway

سرویس‌ها (به همین ترتیب):

1. **Postgres** — پلاگین Railway؛ نسخه ۱۶+
2. **App** — Deploy from GitHub repo → Config file: `/railway.json` (Dockerfile خودکار)
   - Healthcheck path: `/api/health` (دیتابیس را هم چک می‌کند)
   - Migration خودکار است (`preDeployCommand: npx prisma migrate deploy`).
   - ساخت ادمین اول از سیستم خودتان: `BOOTSTRAP_ADMIN_EMAIL=... railway run npm run db:bootstrap-admin`.
   - هرگز `prisma db push` یا `db:seed` را در production اجرا نکنید.
3. **Worker** — همان ریپو، Config file: `/railway.worker.json` (builder = `Dockerfile.worker`)
   - Start command از CMD ایمیج می‌آید (`tsx worker/email-worker.ts`)؛ دستی ست نکنید.
   - همان `DATABASE_URL`, `JWT_SECRET`, `PAYMENT_SIGNATURE_SECRET`, `RESEND_API_KEY`
4. **(اختیاری) Meilisearch** — Docker image `getmeili/meilisearch:v1.13` + `MEILI_MASTER_KEY`
5. **Cron** — چون Railway cron مدیریت‌شده ندارد، از cron-job.org یا GitHub Actions schedule:
   ```
   */5 * * * *  →  curl -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/email
   0 */6 * * *  →  curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/search-sync
   ```

دامنه: Settings → Networking → Custom Domain → رکورد CNAME نزد ثبت‌کننده دامنه.

---

## ۳) ایمیل (Resend)

1. حساب Resend → Domains → Add `baseerno.ir`
2. این رکوردهای DNS را نزد ثبت‌کننده اضافه کن (مقادیر را Resend می‌دهد):
   - `TXT` SPF: `v=spf1 include:resend.com ~all` (یا merge با SPF موجود)
   - سه رکورد `CNAME` DKIM
   - `TXT` DMARC پیشنهادی: `v=DMARC1; p=none; rua=mailto:you@baseerno.ir`
3. صبر تا Verified شدن → `RESEND_API_KEY` (api key production) را در Railway بگذار
4. تست: فراموشی رمز → ایمیل برسد و در Inbox نه Spam

---

## ۴) محتوای واقعی

- [ ] ورود با اکانت ADMIN → `/dashboard/content` → ساخت دوره‌های واقعی + درس‌ها با **لینک ویدیوی معتبر** (Aparat embed یا https مستقیم)
- [ ] اطمینان از نبود دادهٔ دمو پیش از انتشار (`npm run db:reset-demo -- --dry-run` و سپس ریست کنترل‌شده)
- [ ] کتابخانه: صفحه فعلاً فقط **کاتالوگ معرفی** است و فروش/دانلود آنلاین ندارد؛ عنوان، نویسنده، سطح و قیمت‌های نمایش‌داده‌شده را با آموزشگاه تطبیق بده. برای فعال‌سازی فروش دیجیتال، فایل PDF با مجوز انتشار + درگاه پرداخت لازم است
- [ ] متن صفحه terms/privacy را بازخوانی کن

---

## ۵) مانیتورینگ

1. Sentry.io → پروژه Next.js بساز → DSN کپی → `SENTRY_DSN` در Railway
2. UptimeRobot (رایگان) → monitor روی `https://<domain>/api/health` هر ۵ دقیقه
3. بعد از چند روز: `/dashboard/ops` را چک کن (SLO، کندترین کوئری‌ها، صف ایمیل)

---

## ۶) پرداخت واقعی (Zarinpal)

1. پنل زرین‌پال → درخواست مرچنت IPG/ZarinGate
2. `ZARINPAL_MERCHANT_ID` را ست کن، `ZARINPAL_SANDBOX=false`
3. تست end-to-end با مبلغ کم:
   - checkout → درگاه → برگشت به `/api/checkout/callback` → redirect به `/dashboard/courses?enrolled=true`
   - بررسی: نوتیفیکیشن «پرداخت موفق» + ایمیل تأیید + ردیف در finance

---

## ۷) چک‌لیست Smoke پس از دیپلوی

```bash
# سلامت
curl https://<domain>/api/health

# Cron (باید {"ok":true} بدهد نه 401)
curl -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/email

# ثبت‌نام لندینگ → زنگ ادمین باید نوتیفیکیشن بگیرد
# ورود demo نیست! با اکانت واقعی admin وارد شو
```

- [ ] لاگین/ثبت‌نام واقعی + تغییر رمز
- [ ] خرید آزمایشی زرین‌پال (بند ۶)
- [ ] مشاهدهٔ `/library` و کار کردن لینک «تماس با آموزشگاه»
- [ ] چت AI (mock یا واقعی)
- [ ] موبایل: منو، شروع دوره، پخش ویدیو

---

## ۸) نگهداری هفتگی

- [ ] بکاپ: PITR/بکاپ خودکار سرویس Postgres را فعال کن **و** `scripts/backup-db.sh` را روزانه بیرون از Railway (یا با `BACKUP_DIR` روی مقصد پایدار) اجرا کن؛ دیسک کانتینر Railway پایدار نیست
- [ ] ماهانه یکبار `drill-backup-restore.sh` (تست بازگردانی واقعی)
- [ ] قبل از کمپین‌ها: `npx k6 run scripts/load/k6-script.js`

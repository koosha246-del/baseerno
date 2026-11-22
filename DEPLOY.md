# راهنمای Deploy — آموزشگاه زبان بصیر

میزبان رسمی: **Railway (Docker)**. مسیر Vercel حذف شد چون صف ایمیل به یک
فرآیند دائمی (`worker`) نیاز دارد و دو مسیر دیپلوی هم‌زمان باعث drift می‌شد.

## ۱) پیش‌نیازها

- ریپازیتوری GitHub (شاخهٔ `main`)
- حساب Railway
- PostgreSQL: پلاگین Postgres خود Railway یا Neon
- دامنه (مثلاً `baseerno.ir`)
- ساخت secretها: `node scripts/generate-secrets.mjs`

## ۲) سرویس‌ها (به همین ترتیب)

1. **Postgres** — پلاگین Railway (یا Neon). رشتهٔ اتصال را از پنل بردار.
2. **web** — Railway → New Project → Deploy from GitHub repo.
   - Config file: `/railway.json` (builder = `Dockerfile`)
   - Healthcheck: `/api/health` (وضعیت دیتابیس را هم چک می‌کند)
   - Pre-deploy: `npx prisma migrate deploy` (خودکار؛ CLI داخل ایمیج نصب است)
3. **worker** — همان ریپو، سرویس دوم.
   - Config file: `/railway.worker.json` (builder = `Dockerfile.worker`)
   - Start از CMD همان Dockerfile می‌آید: `tsx worker/email-worker.ts`
   - همان `DATABASE_URL`، `JWT_SECRET`، `PAYMENT_SIGNATURE_SECRET` و `RESEND_API_KEY`
   - بدون این سرویس، ایمیل تأیید حساب و بازیابی رمز در صف می‌ماند و ارسال نمی‌شود.
4. **(اختیاری) Meilisearch** — ایمیج `getmeili/meilisearch:v1.13` + `MEILI_MASTER_KEY`
5. **(اختیاری) Redis** — برای rate-limit مشترک بین نمونه‌ها

در Railway برای هر سرویس، مسیر فایل config را در
Settings → Config-as-code ست کنید.

## ۳) متغیرهای محیطی

فهرست کامل و الزام‌ها در [`PRODUCTION_CHECKLIST.md`](./PRODUCTION_CHECKLIST.md)
بخش ۱ آمده است. حداقلِ لازم برای بالا آمدن:

```
DATABASE_URL=
JWT_SECRET=
PAYMENT_SIGNATURE_SECRET=
NEXT_PUBLIC_SITE_URL=https://baseerno.ir
```

`NEXT_PUBLIC_SITE_URL` در زمان build داخل باندل کلاینت درون‌ریزی می‌شود و
سه متغیر دیگر به‌صورت `ARG` در `Dockerfile` تعریف شده‌اند؛ چون `next build`
ماژول‌های route را اجرا می‌کند و `env.ts` در production fail-fast است.

## ۴) دامنه

Settings → Networking → Custom Domain → رکورد CNAME نزد ثبت‌کنندهٔ دامنه.
بعد از فعال شدن HTTPS، `https://<domain>/api/health` باید `200` و
`{"checks":{"db":"ok"}}` برگرداند.

## ۵) Migration و ادمین اول

- Migrationها با `preDeployCommand` و `prisma migrate deploy` اجرا می‌شوند؛
  هیچ دستور دستی لازم نیست.
- **هرگز** `prisma db push` یا `prisma db seed` روی production اجرا نکنید.
  `db push` تاریخچهٔ migration را دور می‌زند و `seed` داده‌های دمو می‌سازد.
- ساخت اولین ادمین (یک‌بار، از سیستم خودتان با env همان سرویس):

```bash
railway run npm run db:bootstrap-admin
# یا با تعیین صریح:
BOOTSTRAP_ADMIN_EMAIL=info@baseerno.ir railway run npm run db:bootstrap-admin
```

اسکریپت رمز را یک‌بار چاپ می‌کند؛ بلافاصله از `/dashboard/settings` عوضش کنید.

## ۶) بکاپ

- Postgres مدیریت‌شده (Neon/Railway) باید PITR یا بکاپ خودکار فعال داشته باشد؛
  این خط اول دفاع است.
- `scripts/backup-db.sh` یک dump منطقی می‌گیرد، اما روی دیسک کانتینرِ Railway
  پایدار نیست. آن را روی سیستم/سرور خودتان یا یک مقصد خارجی (S3/R2) با
  `BACKUP_DIR` اجرا کنید.
- یک بار `scripts/drill-backup-restore.sh` را روی محیط staging اجرا کنید تا
  بازیابی واقعاً تست شود.

## ۷) عیب‌یابی

- **Build failed:** مقادیر `DATABASE_URL`، `JWT_SECRET`،
  `PAYMENT_SIGNATURE_SECRET` و `NEXT_PUBLIC_SITE_URL` در Variables ست باشند.
- **502 / healthcheck failed:** لاگ web را ببینید؛ `/api/health` وضعیت DB را
  برمی‌گرداند. اگر DB در دسترس نباشد، health عمداً `503` می‌دهد.
- **ایمیل نمی‌آید:** سرویس worker باید Running باشد و `RESEND_API_KEY` را
  داشته باشد؛ سپس `npm run verify:email-queue` را روی محیط تست اجرا کنید.
- **worker crash-loop:** بدون `JWT_SECRET` و `PAYMENT_SIGNATURE_SECRET`،
  `env.ts` در production بالا نمی‌آید.

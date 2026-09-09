"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Copy, Check, KeyRound, ShieldQuestion } from "lucide-react";
import { toast } from "sonner";

interface TeacherOption {
  id: string;
  name: string;
}

interface CreatedStudent {
  student: { id: string; name: string; nationalId: string | null; phone: string | null };
  credentials: { username: string; password: string };
}

/**
 * CreateStudentForm — admin student provisioning (spec §6).
 *
 * The admin fills ONLY student data; the username (کد ملی) and the fixed
 * password are the system's output, shown exactly once after creation.
 * There is no "password" field on purpose — the credential is generated
 * (generateFixedPassword) and bcrypt-hashed server-side. The plaintext
 * exists only in this one response and this component's state.
 */
export function CreateStudentForm({ teachers }: { teachers: TeacherOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<CreatedStudent | null>(null);
  const [copied, setCopied] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [className, setClassName] = useState("");
  const [teacherId, setTeacherId] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          nationalId,
          phone,
          email: email.trim() || undefined,
          className: className.trim() || undefined,
          teacherId: teacherId || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as CreatedStudent & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "ساخت حساب با خطا مواجه شد.");
        return;
      }
      setCreated(data);
      // Fresh credentials toast + optimistic list refresh.
      toast.success("حساب دانش‌آموز ساخته شد.");
      router.refresh();
      setFirstName("");
      setLastName("");
      setNationalId("");
      setPhone("");
      setEmail("");
      setClassName("");
      setTeacherId("");
    } catch {
      setError("اتصال به سرور برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function copyCredentials() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(
        `نام کاربری: ${created.credentials.username}\nرمز عبور: ${created.credentials.password}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — admin can select manually */
    }
  }

  const input =
    "w-full rounded-lg border border-ink-900/10 bg-sand-100 px-4 py-2.5 text-sm text-ink-900 placeholder:text-fg-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";
  const label = "mb-1 block text-xs font-medium text-fg-secondary";

  return (
    <div className="rounded-xl border border-ink-900/10 bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-5 py-4 text-sm font-bold text-ink-900"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <UserPlus className="size-4 text-accent" />
          ساخت حساب دانش‌آموز
        </span>
        <span className="text-xs font-medium text-fg-muted">
          نام کاربری = کد ملی · رمز: تولید خودکار سیستم
        </span>
      </button>

      {open && !created ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 border-t border-ink-900/10 p-5">
          {error ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="cs-first">نام</label>
              <input id="cs-first" className={input} value={firstName} onChange={(e) => setFirstName(e.target.value)} required minLength={2} />
            </div>
            <div>
              <label className={label} htmlFor="cs-last">نام خانوادگی</label>
              <input id="cs-last" className={input} value={lastName} onChange={(e) => setLastName(e.target.value)} required minLength={2} />
            </div>
            <div>
              <label className={label} htmlFor="cs-nat">کد ملی (نام کاربری ورود)</label>
              <input id="cs-nat" className={input} dir="ltr" inputMode="numeric" maxLength={10} value={nationalId} onChange={(e) => setNationalId(e.target.value)} placeholder="۰۰۸۴۵۷۹۱۲۹" required />
            </div>
            <div>
              <label className={label} htmlFor="cs-phone">موبایل (ورود با پیامک)</label>
              <input id="cs-phone" className={input} dir="ltr" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09121234567" required />
            </div>
            <div>
              <label className={label} htmlFor="cs-email">ایمیل (اختیاری)</label>
              <input id="cs-email" className={input} dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="اختیاری" />
            </div>
            <div>
              <label className={label} htmlFor="cs-class">کلاس</label>
              <input id="cs-class" className={input} value={className} onChange={(e) => setClassName(e.target.value)} placeholder="مثلاً پایه ۱۰ - دوره F1" />
            </div>
            <div className="sm:col-span-2">
              <label className={label} htmlFor="cs-teacher">معلم مسئول</label>
              <select id="cs-teacher" className={input} value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
                <option value="">— انتخاب نکنید —</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-fg-muted">
            <ShieldQuestion className="size-4 shrink-0" />
            رمز عبور توسط سیستم ساخته می‌شود؛ فقط یک‌بار پس از ساخت نمایش داده می‌شود.
          </div>
          <button
            type="submit"
            disabled={busy}
            className="flex w-fit items-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-bold text-ink-900 hover:bg-accent-hover disabled:opacity-50"
          >
            {busy ? "در حال ساخت..." : "ساخت حساب"}
          </button>
        </form>
      ) : null}

      {created ? (
        /* One-time credential screen (spec §6): after this view is closed,
           the plaintext password exists nowhere but the admin's clipboard
           / printed sheet. */
        <div className="border-t border-ink-900/10 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-status-success">
            <Check className="size-4" />
            حساب «{created.student.name}» ساخته شد
          </div>
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
            <p className="mb-3 text-xs font-bold text-amber-800">
              ⚠ این اطلاعات فقط یک‌بار نمایش داده می‌شود. همین حالا برای دانش‌آموز ارسال کنید.
            </p>
            <div className="flex flex-col gap-1.5 text-sm" dir="ltr">
              <p><span className="font-mono font-bold">{created.credentials.username}</span> = نام کاربری</p>
              <p><span className="font-mono font-bold">{created.credentials.password}</span> = رمز عبور</p>
            </div>
            <button
              type="button"
              onClick={copyCredentials}
              className="mt-3 flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-4 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "کپی شد" : "کپی اعتبارنامه"}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCreated(null)}
            className="mt-4 flex items-center gap-2 rounded-lg bg-accent px-5 py-2 text-sm font-bold text-ink-900 hover:bg-accent-hover"
          >
            <KeyRound className="size-4" />
            ساخت دانش‌آموز بعدی
          </button>
        </div>
      ) : null}
    </div>
  );
}

import { getCurrentUser } from "@/lib/auth/session";
import { SettingsForm } from "./SettingsForm";
import { PasswordForm } from "./PasswordForm";
import { TwoFactorForm } from "./TwoFactorForm";
import { featureEnabled } from "@/lib/phases";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-900">تنظیمات</h1>
        <p className="mt-1 text-sm text-fg-secondary">مدیریت حساب کاربری</p>
      </div>

      <SettingsForm user={user} />
      {/* 2FA is tier-3 (phases.ts twoFactor). Its API is gated in
          api-phases, so rendering the setup panel on a lower tier would
          show a form whose POST/DELETE just 403s. */}
      {featureEnabled("twoFactor") && <TwoFactorForm />}
      {/* Spec §7: admin-provisioned students (nationalId) hold a fixed
          password — /api/user/password refuses them, so don't render the
          form (they'd only see a 403). Self-registered students keep it. */}
      {!(user.role === "STUDENT" && user.nationalId) && <PasswordForm />}
    </div>
  );
}

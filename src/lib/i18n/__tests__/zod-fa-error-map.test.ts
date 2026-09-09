import { describe, it, expect } from "vitest";
import { z } from "zod";

// Side-effect import: installs the global Persian error map.
import "../zod-fa-error-map";

/**
 * Reproduces the exact leak found by live bug-hunting: POST /api/contact
 * with a missing `subject` returned HTTP 422 {"error":"Required"} — raw
 * English Zod built-in rendered verbatim into a Persian form.
 */
describe("Persian zod error map", () => {
  it("maps a missing required field to Persian (not English 'Required')", () => {
    const schema = z.object({ subject: z.string().min(3, "موضوع خیلی کوتاهه.") });
    const r = schema.safeParse({});
    expect(r.success).toBe(false);
    if (r.success) return;
    const msg = r.error.issues[0]?.message;
    expect(msg).toBe("این فیلد الزامی است.");
    expect(msg).not.toBe("Required");
  });

  it("keeps schema-provided messages authoritative", () => {
    const schema = z.object({ name: z.string().min(3, "نام باید حداقل ۳ حرف باشد.") });
    const r = schema.safeParse({ name: "ا" });
    expect(r.success).toBe(false);
    if (r.success) return;
    expect(r.error.issues[0]?.message).toBe("نام باید حداقل ۳ حرف باشد.");
  });

  it("maps an invalid email (unannotated) to Persian", () => {
    const schema = z.object({ email: z.string().email() });
    const r = schema.safeParse({ email: "nope" });
    expect(r.success).toBe(false);
    if (r.success) return;
    expect(r.error.issues[0]?.message).toBe("ایمیل معتبر نیست.");
  });
});

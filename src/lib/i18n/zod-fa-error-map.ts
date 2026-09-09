/**
 * Global Persian Zod error map — imported once from src/instrumentation.ts
 * so every API route's validation errors speak the user's language.
 *
 * Why: schemas only localize the constraints they annotate
 * (`.min(3, "…")`). When a required field is MISSING entirely, Zod emits
 * its built-in English issue (`invalid_type`, expected string, received
 * undefined → message "Required"), and routes return
 * `issues[0].message` verbatim to the client — so users saw raw English
 * "Required" in Persian forms (reproduced live on POST /api/contact).
 *
 * Field-level custom messages always win (Zod uses the schema message
 * first); this map only replaces the generic built-ins.
 */
import { z } from "zod";

z.setErrorMap((issue, ctx) => {
  switch (issue.code) {
    case "invalid_type":
      return issue.received === "undefined"
        ? { message: "این فیلد الزامی است." }
        : { message: "نوع داده نامعتبر است." };
    case "invalid_string":
      return issue.validation === "email"
        ? { message: "ایمیل معتبر نیست." }
        : { message: ctx.defaultError };
    case "too_small":
      return typeof issue.minimum === "number"
        ? { message: `خیلی کوتاه است — حداقل ${issue.minimum} کاراکتر.` }
        : { message: "مقدار خیلی کوچک است." };
    case "too_big":
      return typeof issue.maximum === "number"
        ? { message: `خیلی بلند است — حداکثر ${issue.maximum} کاراکتر.` }
        : { message: "مقدار خیلی بزرگ است." };
    case "invalid_enum_value":
    case "invalid_literal":
      return { message: "مقدار نامعتبر است." };
    default:
      return { message: ctx.defaultError };
  }
});

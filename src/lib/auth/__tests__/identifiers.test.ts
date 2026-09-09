import { describe, it, expect } from "vitest";
import {
  parseIdentifier,
  normalizeNationalId,
  normalizePhone,
  toLatinDigits,
  syntheticEmail,
} from "../identifiers";

describe("toLatinDigits", () => {
  it("folds Persian and Arabic digits", () => {
    expect(toLatinDigits("۰۰۸۴۵۷۹۱۲۹")).toBe("0084579129");
    expect(toLatinDigits("٠٩١٢١٢٣٤٥٦٧")).toBe("09121234567");
  });
  it("strips ZWNJ/ZWSP and trims", () => {
    expect(toLatinDigits(" ۰۹۱۲‌‏ ")).toBe("0912");
  });
});

describe("normalizeNationalId", () => {
  it("accepts valid checksum IDs in any digit script", () => {
    expect(normalizeNationalId("0084579129")?.value).toBe("0084579129");
    expect(normalizeNationalId("۰۰۸۴۵۷۹۱۲۹")?.value).toBe("0084579129");
    expect(normalizeNationalId("008-457-9129")?.value).toBe("0084579129");
  });
  it("rejects bad checksum, repeated digits, wrong length", () => {
    expect(normalizeNationalId("0084579123")?.error).toBeDefined();
    expect(normalizeNationalId("1111111111")?.error).toBeDefined();
    expect(normalizeNationalId("12345")?.error).toBeDefined();
  });
});

describe("normalizePhone", () => {
  it("canonicalizes every common Iranian input to +98", () => {
    const forms = [
      "09121234567",
      "+989121234567",
      "989121234567",
      "9121234567",
      "0098 912 123 4567",
      "۰۹۱۲۱۲۳۴۵۶۷",
    ];
    for (const f of forms) {
      expect(normalizePhone(f)?.value, `form ${f}`).toBe("+989121234567");
    }
  });
  it("rejects non-mobile numbers", () => {
    expect(normalizePhone("+982112345678")?.error).toBeDefined(); // landline
    expect(normalizePhone("12345")?.error).toBeDefined();
  });
});

describe("parseIdentifier", () => {
  it("classifies email / phone / nationalId", () => {
    expect(parseIdentifier("a@b.com").kind).toBe("email");
    expect(parseIdentifier("09121234567").kind).toBe("phone");
    expect(parseIdentifier("+989121234567").kind).toBe("phone");
    expect(parseIdentifier("0084579129").kind).toBe("nationalId");
  });
  it("errors on garbage input", () => {
    expect(parseIdentifier("abc123").error).toBeDefined();
  });
  it("syntheticEmail is stable + unique per nationalId", () => {
    expect(syntheticEmail("0084579129")).toBe("0084579129@no-email.invalid");
  });
});

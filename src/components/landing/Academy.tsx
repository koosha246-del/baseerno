import Image from "next/image";
import { REGISTER_HREF, site } from "@/lib/landing-data";
import { Button } from "./Button";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const facts = [
  { label: "نام مجموعه", value: site.brand },
  { label: "شهر", value: site.city },
  { label: "مخاطبان", value: "کودکان و نوجوانان" },
  { label: "خدمات", value: "مشاوره، تعیین سطح و آموزش زبان انگلیسی" },
];

export function Academy() {
  return (
    <section
      id="about"
      className="relative overflow-hidden bg-white py-20 sm:py-24 lg:py-32"
    >
      <div className="container-x">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* تصویر واقعی ساختمان */}
          <Reveal className="relative lg:col-span-7">
            <figure className="relative">
              <div className="overflow-hidden rounded-3xl border border-ink-900/10 bg-sand-100 shadow-soft">
                <Image
                  src="/images/building.webp"
                  alt={`نمای ساختمان ${site.brand}`}
                  width={1200}
                  height={825}
                  sizes="(min-width: 1024px) 58vw, 100vw"
                  className="aspect-[16/11] w-full object-cover transition-transform duration-700 ease-out hover:scale-[1.02]"
                />
              </div>
              {/* برچسب موقعیت + لینک مسیریابی */}
              <figcaption className="absolute bottom-4 right-4 flex flex-wrap items-center gap-2 sm:bottom-6 sm:right-6">
                <span className="flex items-center gap-2 rounded-xl border border-white/60 bg-white/90 px-3.5 py-2 text-sm font-semibold text-ink-900 shadow-soft backdrop-blur-sm">
                  <svg
                    viewBox="0 0 20 20"
                    className="h-4 w-4 text-blue-600"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M10 18s6-5.2 6-10A6 6 0 0 0 4 8c0 4.8 6 10 6 10z" />
                    <circle cx="10" cy="8" r="2" />
                  </svg>
                  {site.city}
                </span>
                {/* مسیریابی در نقشه — embed گوگل‌مپ در RTL باعث جابه‌جایی layout
                    و درخواست‌های third-party می‌شود؛ لینک سبک‌تر و پایدارتر است. */}
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${site.brand} ${site.city}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow-soft transition-colors hover:bg-blue-700"
                >
                  مسیریابی
                  <svg
                    viewBox="0 0 20 20"
                    className="h-3.5 w-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17 3L3 10l6 2 2 6 6-15z" />
                  </svg>
                </a>
              </figcaption>
            </figure>
            {/* کارت زرد کوچک برای عمق */}
            <div
              className="absolute -left-3 -top-3 -z-10 hidden h-28 w-28 rounded-2xl bg-sun-400 lg:block"
              aria-hidden="true"
            />
          </Reveal>

          {/* بلاک متن */}
          <div className="lg:col-span-5">
            <SectionHeading
              chapter="۰۵ · پیوستن"
              title="یک فضای واقعی برای شروع یک مسیر واقعی"
              lead={
                <>
                  {site.brand} بستری برای یادگیری زبان انگلیسی کودکان و نوجوانان فراهم کرده است؛
                  جایی که یادگیری با تعیین سطح شروع می‌شود و با یک مسیر مشخص ادامه پیدا می‌کند.
                </>
              }
            />

            <Reveal delay={100} className="mt-8">
              <dl className="divide-y divide-ink-900/10 rounded-2xl border border-ink-900/10 bg-sand-50">
                {facts.map((f) => (
                  <div
                    key={f.label}
                    className="grid grid-cols-[110px_1fr] gap-3 px-5 py-3.5 text-[15px]"
                  >
                    <dt className="text-ink-400">{f.label}</dt>
                    <dd className="font-semibold text-ink-900">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>

            <Reveal delay={180} className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button href={REGISTER_HREF} size="lg">
                تعیین سطح و ثبت‌نام
              </Button>
              <Button href={`tel:${site.phone}`} variant="secondary" size="lg" icon={false}>
                <svg
                  viewBox="0 0 20 20"
                  className="h-4 w-4 text-blue-600"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 3h3l2 5-2.5 1.5a9 9 0 0 0 4 4L12 11l5 2v3a1 1 0 0 1-1 1A13 13 0 0 1 3 4a1 1 0 0 1 1-1z" />
                </svg>
                تماس با آموزشگاه
              </Button>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

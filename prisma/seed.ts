import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { withUtcSession } from "../src/lib/db/conn";

/**
 * DEVELOPMENT / CI ONLY.
 *
 * This seed deletes every row before inserting demo users, courses and
 * payments. Running it against production would destroy real data, so it
 * requires an explicit opt-in and refuses to run under NODE_ENV=production.
 */
if (process.env.NODE_ENV === "production" || process.env.ALLOW_DESTRUCTIVE_SEED !== "yes") {
  console.error(
    "خطا: prisma/seed.ts deletes ALL rows and creates demo accounts.\n" +
      "   It is for local development and CI only.\n" +
      "   Set ALLOW_DESTRUCTIVE_SEED=yes to confirm (never on production).",
  );
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString: withUtcSession(process.env.DATABASE_URL!) });
const prisma = new PrismaClient({ adapter });

const daysAgo = (d: number) => new Date(Date.now() - d * 86400000);

async function main() {
  console.log("🌱 Seeding database...");

  // Clean existing data (children first — required FKs are ON DELETE
  // RESTRICT, so Notification/Conversation/ChatMessage must go before
  // users or re-seeding on a used database fails with P2003).
  await prisma.chatMessage.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.lessonProgress.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.passwordReset.deleteMany();
  await prisma.message.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.certificate.deleteMany();
  await prisma.grade.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.lessonProgress.deleteMany();
  await prisma.lesson.deleteMany();
  await prisma.course.deleteMany();
  await prisma.user.deleteMany();

  // ─── Users ─────────────────────────────────────────────────────
  // Teachers first: students below reference teacherId (FK).
  const teacher1 = await prisma.user.create({
    data: {
      id: "u_teacher_1",
      name: "دکتر سارا محمدی",
      email: "teacher@baseerno.ir",
      passwordHash: "$2b$12$zGlwX4M67JYaDXr8IvQyH.4wpcS491t6K9k4qJ7vQh0p.4ikJuO62",
      role: "TEACHER",
      phone: "09120000002",
      bio: "مدرس زبان انگلیسی با ۱۲ سال تجربه تدریس کودکان و نوجوانان.",
      createdAt: daysAgo(300),
    },
  });

  const student1 = await prisma.user.create({
    data: {
      id: "u_student_1",
      name: "نیما رستگار",
      email: "student@baseerno.ir",
      passwordHash: "$2b$12$dfTRc448mCD/gx/Cg7vVs.xCPwjY7KiAHPKm/MJkSWILe8PnviaMO",
      role: "STUDENT",
      phone: "09120000001",
      // کد ملی نمونه با checksum معتبر — ورود با نام کاربری در تست‌ها.
      nationalId: "0084579129",
      className: "پایه ۱۰ - دوره F1",
      teacherId: "u_teacher_1",
      bio: "زبان‌آموز انگلیسی، در مسیر یادگیری از صفر تا مکالمه.",
      createdAt: daysAgo(120),
    },
  });

  const admin1 = await prisma.user.create({
    data: {
      id: "u_admin_1",
      name: "مدیر سیستم",
      email: "admin@baseerno.ir",
      passwordHash: "$2b$12$RQ3ygmzWpuOnNVVcjJoczu10T.ye2mChUBDXavzBdqOZrw1Ti.SMW",
      role: "ADMIN",
      phone: "09120000003",
      bio: "مدیریت پلتفرم بصیر نو.",
      createdAt: daysAgo(400),
    },
  });

  const student2 = await prisma.user.create({
    data: {
      id: "u_student_2",
      name: "مریم احمدی",
      email: "maryam@example.com",
      passwordHash: "$2b$12$dfTRc448mCD/gx/Cg7vVs.xCPwjY7KiAHPKm/MJkSWILe8PnviaMO",
      role: "STUDENT",
      phone: "09120000011",
      nationalId: "0401234568",
      className: "پایه ۱۱ - دوره G2",
      teacherId: "u_teacher_1",
      createdAt: daysAgo(80),
    },
  });

  const teacher2 = await prisma.user.create({
    data: {
      id: "u_teacher_2",
      name: "مهندس رضا کریمی",
      email: "reza@example.com",
      passwordHash: "$2b$12$zGlwX4M67JYaDXr8IvQyH.4wpcS491t6K9k4qJ7vQh0p.4ikJuO62",
      role: "TEACHER",
      phone: "09120000022",
      bio: "مدرس گرامر و آمادگی آیلتس.",
      createdAt: daysAgo(250),
    },
  });

  const student3 = await prisma.user.create({
    data: {
      id: "u_student_3",
      name: "علی کریمی",
      email: "ali@example.com",
      passwordHash: "$2b$12$dfTRc448mCD/gx/Cg7vVs.xCPwjY7KiAHPKm/MJkSWILe8PnviaMO",
      role: "STUDENT",
      phone: "09120000012",
      nationalId: "1593456786",
      className: "پایه ۹ - دوره M1",
      teacherId: "u_teacher_2",
      createdAt: daysAgo(45),
    },
  });

  console.log(`  ✅ Users: ${student1.name}, ${teacher1.name}, ${admin1.name}, ${student2.name}, ${student3.name}, ${teacher2.name}`);

  // ─── Courses ───────────────────────────────────────────────────
  // English-language catalog for Persian-speaking learners. The
  // four existing ids (c_fundamentals/presentation/voice/leadership)
  // are RETAINED because enrollments/grades/payments below reference
  // them by id (FK ON DELETE RESTRICT) — titles/content are repointed
  // to the new catalog; two skill courses were dropped so no row is
  // orphaned. Prices line up with the seeded payments by design.
  const c1 = await prisma.course.create({
    data: {
      id: "c_fundamentals",
      slug: "english-zero",
      title: "انگلیسی از صفر",
      subtitle: "حروف الفبا، کلمات پایه و اولین جمله‌ها",
      description: "نقطه شروع ایده‌آل برای کسی که از صفر مطلق می‌خواهد انگلیسی را با تصویر، صدا و فعالیت‌های کوتاه یاد بگیرد.",
      longDescription:
        "در این دوره با حروف، صداها و اولین واژه‌های کاربردی انگلیسی آشنا می‌شوید. هر درس با بازی، تصویر و تمرین صوتی پیش می‌رود تا یادگیری از همان جلسه اول لذت‌بخش و ملموس باشد. مناسب بچه‌ها و نوجوانانی که هیچ پیش‌زمینه‌ای ندارند.",
      outcomes: [
        "شناخت کامل حروف الفبا و صداهای پایه",
        "ساختن اولین جمله‌های ساده انگلیسی",
        "درک و به‌کارگیری حدود ۱۰۰ واژه کاربردی",
        "اعتمادبه‌نفس در مکالمه‌های بسیار ساده",
      ],
      requirements: [
        "هیچ پیش‌نیازی ندارد — از صفر مطلق شروع می‌شود",
        "دسترسی به اینترنت برای ویدیوها و تمرین‌ها",
      ],
      reviews: 2148,
      bestseller: true,
      mentorId: teacher1.id,
      price: 850000,
      originalPrice: 1200000,
      level: "مبتدی مطلق",
      category: "grammar",
      durationHours: 18,
      lessons: 0,
      rating: 4.9,
      glyph: "📘",
      accent: "violet",
      published: true,
      createdAt: daysAgo(200),
    },
  });

  const c2 = await prisma.course.create({
    data: {
      id: "c_presentation",
      slug: "grammar-a1",
      title: "گرامر پایه A1",
      subtitle: "زمان حال ساده، افعال to be، ضمایر",
      description: "ساخت پایه‌ی گرامر انگلیسی؛ از فعل to be و ضمایر تا زمان حال ساده با مثال‌های واقعی و تمرین‌های فوری.",
      longDescription:
        "این دوره ستون‌های گرامر انگلیسی را می‌سازد: افعال to be، ضمایر فاعلی و مفعولی، زمان حال ساده و پرسشی. هر قاعده با ده‌ها مثال و تمرین تعاملی تثبیت می‌شود تا در گفتار و نوشتن طبیعی به کار رود.",
      outcomes: [
        "تسلط بر افعال to be و ضمایر",
        "ساخت جمله‌های صحیح در زمان حال ساده",
        "تشخیص و رفع خطاهای رایج گرامری",
        "آماده‌سازی برای سطح A2",
      ],
      requirements: [
        "آشنایی با حروف انگلیسی",
        "پیشنهاد: گذراندن دوره «انگلیسی از صفر»",
      ],
      reviews: 1567,
      bestseller: true,
      mentorId: teacher2.id,
      price: 1200000,
      level: "مقدماتی",
      category: "grammar",
      durationHours: 24,
      lessons: 0,
      rating: 4.8,
      glyph: "✏️",
      accent: "pink",
      published: true,
      createdAt: daysAgo(180),
    },
  });

  const c3 = await prisma.course.create({
    data: {
      id: "c_voice",
      slug: "vocabulary-daily",
      title: "واژگان روزمره",
      subtitle: "۱۰۰۰ لغت پرکاربرد با مثال واقعی",
      description: "دایره واژگان خود را با ۱۰۰۰ کلمه‌ی پرکاربرد در موقعیت‌های روزمره بسازید؛ با مثال، تصویر و مرور فاصله‌دار.",
      longDescription:
        "مهم‌ترین ۱۰۰۰ واژه‌ی انگلیسی در قالب موضوع‌های روزمره (خانواده، خرید، سفر، مدرسه) آموزش داده می‌شوند. هر واژه در جمله و با تلفظ صحیح تمرین می‌شود و مرور فاصله‌دار تضمین می‌کند که در حافظه بلندمدت بماند.",
      outcomes: [
        "یادگیری ۱۰۰۰ واژه‌ی پرکاربرد",
        "به‌کارگیری لغات در جمله‌های واقعی",
        "تقویت املا و تلفظ همزمان",
        "افزایش روانی در درک مطلب",
      ],
      requirements: [
        "سطح مقدماتی گرامر",
        "حداقل آشنایی با حروف و صداها",
      ],
      reviews: 932,
      bestseller: false,
      mentorId: teacher1.id,
      price: 980000,
      level: "مقدماتی تا متوسط",
      category: "vocabulary",
      durationHours: 16,
      lessons: 0,
      rating: 4.9,
      glyph: "📚",
      accent: "orchid",
      published: true,
      createdAt: daysAgo(160),
    },
  });

  const c4 = await prisma.course.create({
    data: {
      id: "c_leadership",
      slug: "ielts-prep",
      title: "آمادگی آیلتس",
      subtitle: "تکنیک‌های ۴ مهارت + آزمون شبیه‌سازی",
      description: "برای هدف نمره‌های بالای آیلتس؛ هر چهار مهارت Listening, Reading, Writing, Speaking با تکنیک و آزمون شبیه‌سازی.",
      longDescription:
        "دوره‌ای فشرده و هدفمند برای آزمون آیلتس. تکنیک‌های هر چهار مهارت به‌صورت جدا آموزش داده می‌شود و با آزمون‌های شبیه‌سازی، زمان‌بندی و استراتژی جلسه‌ی آزمون را تمرین می‌کنید. مناسب داوطلبان آکادمیک و جنرال.",
      outcomes: [
        "تسلط بر تکنیک‌های هر چهار مهارت آیلتس",
        "مدیریت زمان در جلسه‌ی آزمون",
        "رفع خطاهای رایج Task 1 و Task 2",
        "اعتمادبه‌نفس برای نمره‌ی هدف",
      ],
      requirements: [
        "حداقل سطح B1/B2 در انگلیسی",
        "آشنایی با ساختار آزمون آیلتس",
      ],
      reviews: 645,
      bestseller: false,
      mentorId: teacher1.id,
      price: 1650000,
      level: "پیشرفته",
      category: "ielts",
      durationHours: 28,
      lessons: 0,
      rating: 5.0,
      glyph: "🎯",
      accent: "amber",
      published: true,
      createdAt: daysAgo(90),
    },
  });

  console.log(`  ✅ Courses: ${c1.title}, ${c2.title}, ${c3.title}, ${c4.title}`);

  // ─── Lessons (c_fundamentals — first lesson is free) ───────────
  await prisma.lesson.createMany({
    data: [
      {
        id: "l_1",
        courseId: c1.id,
        title: "مقدمه: حروف الفبای انگلیسی",
        type: "video",
        videoUrl: "https://www.youtube.com/embed/ScMzIvxBSi4",
        durationMinutes: 8,
        sortOrder: 1,
        isFree: true,
        published: true,
      },
      {
        id: "l_2",
        courseId: c1.id,
        title: "صداهای پایه و تلفظ",
        type: "video",
        videoUrl: "https://www.youtube.com/embed/ScMzIvxBSi4",
        durationMinutes: 12,
        sortOrder: 2,
        isFree: false,
        published: true,
      },
      {
        id: "l_3",
        courseId: c1.id,
        title: "اولین کلمه‌ها و عبارت‌ها",
        type: "video",
        videoUrl: "https://www.youtube.com/embed/ScMzIvxBSi4",
        durationMinutes: 15,
        sortOrder: 3,
        isFree: false,
        published: true,
      },
    ],
  });

  console.log("  ✅ Lessons: 3 created for english-zero (first lesson free)");

  // Grammar + vocabulary lessons for the remaining demo courses so the
  // progress bar / completion gate have real content to work with.
  await prisma.lesson.createMany({
    data: [
      { id: "l_4", courseId: c2.id, title: "افعال to be", type: "video", durationMinutes: 10, sortOrder: 1, isFree: true, published: true },
      { id: "l_5", courseId: c2.id, title: "زمان حال ساده", type: "video", durationMinutes: 14, sortOrder: 2, published: true },
      { id: "l_6", courseId: c2.id, title: "جمله‌های پرسشی", type: "video", durationMinutes: 12, sortOrder: 3, published: true },
      { id: "l_7", courseId: c3.id, title: "واژگان خانواده", type: "video", durationMinutes: 9, sortOrder: 1, isFree: true, published: true },
      { id: "l_8", courseId: c3.id, title: "اشیاء روزمره", type: "video", durationMinutes: 11, sortOrder: 2, published: true },
      { id: "l_9", courseId: c3.id, title: "رنگ‌ها و اعداد", type: "video", durationMinutes: 8, sortOrder: 3, published: true },
    ],
  });

  console.log("  ✅ Lessons: +6 across grammar/vocabulary courses");

  // Keep Course.lessons (a denormalized display count) honest. The old seed
  // wrote marketing numbers (64/82/48/96) while creating only 3 lessons each,
  // which made progress and course cards lie about the catalog size.
  for (const course of [c1, c2, c3, c4]) {
    const lessonCount = await prisma.lesson.count({ where: { courseId: course.id } });
    await prisma.course.update({
      where: { id: course.id },
      data: { lessons: lessonCount },
    });
  }
  console.log("  ✅ Course.lessons synchronized with actual Lesson rows");

  // ─── Enrollments ───────────────────────────────────────────────
  const e1 = await prisma.enrollment.create({
    data: {
      id: "e_1",
      userId: student1.id,
      courseId: c1.id,
      progress: 100,
      status: "COMPLETED",
      enrolledAt: daysAgo(100),
      completedAt: daysAgo(60),
    },
  });

  await prisma.enrollment.create({
    data: {
      id: "e_2",
      userId: student1.id,
      courseId: c2.id,
      progress: 67,
      status: "ACTIVE",
      enrolledAt: daysAgo(40),
    },
  });

  await prisma.enrollment.create({
    data: {
      id: "e_3",
      userId: student1.id,
      courseId: c3.id,
      progress: 33,
      status: "ACTIVE",
      enrolledAt: daysAgo(10),
    },
  });

  const e4 = await prisma.enrollment.create({
    data: {
      id: "e_4",
      userId: student2.id,
      courseId: c1.id,
      progress: 67,
      status: "ACTIVE",
      enrolledAt: daysAgo(50),
    },
  });

  await prisma.enrollment.create({
    data: {
      id: "e_5",
      userId: student3.id,
      courseId: c3.id,
      progress: 33,
      status: "ACTIVE",
      enrolledAt: daysAgo(30),
    },
  });

  console.log(`  ✅ Enrollments: 5 created`);

  // ─── Lesson progress rows (source of the Enrollment.progress above) ─
  // e_1: all 3 english-zero lessons → 100% (matches cert_1 + the
  // teacher certificate 100%-gate). Others mirror their stored percent.
  await prisma.lessonProgress.createMany({
    data: [
      { userId: student1.id, lessonId: "l_1", courseId: c1.id, completedAt: daysAgo(95) },
      { userId: student1.id, lessonId: "l_2", courseId: c1.id, completedAt: daysAgo(75) },
      { userId: student1.id, lessonId: "l_3", courseId: c1.id, completedAt: daysAgo(62) },
      { userId: student2.id, lessonId: "l_1", courseId: c1.id, completedAt: daysAgo(45) },
      { userId: student2.id, lessonId: "l_2", courseId: c1.id, completedAt: daysAgo(30) },
      { userId: student1.id, lessonId: "l_4", courseId: c2.id, completedAt: daysAgo(35) },
      { userId: student1.id, lessonId: "l_5", courseId: c2.id, completedAt: daysAgo(20) },
      { userId: student1.id, lessonId: "l_7", courseId: c3.id, completedAt: daysAgo(8) },
      { userId: student3.id, lessonId: "l_7", courseId: c3.id, completedAt: daysAgo(25) },
    ],
  });

  console.log(`  ✅ LessonProgress: 9 rows (consistent with enrollment %)`);

  // ─── Grades ────────────────────────────────────────────────────
  await prisma.grade.create({
    data: {
      id: "g_1",
      userId: student1.id,
      courseId: c1.id,
      enrollmentId: e1.id,
      score: 18.5,
      feedback: "پیشرفت عالی در تلفظ و جمله‌سازی.",
      gradedAt: daysAgo(58),
      teacherId: teacher1.id,
    },
  });

  await prisma.grade.create({
    data: {
      id: "g_2",
      userId: student2.id,
      courseId: c1.id,
      enrollmentId: e4.id,
      score: 17,
      feedback: "تمرینات را ادامه بده.",
      gradedAt: daysAgo(20),
      teacherId: teacher1.id,
    },
  });

  console.log(`  ✅ Grades: 2 created`);

  // ─── Certificate ───────────────────────────────────────────────
  await prisma.certificate.create({
    data: {
      id: "cert_1",
      userId: student1.id,
      courseId: c1.id,
      enrollmentId: e1.id,
      certificateNumber: "BN-1403-0001",
      issueDate: daysAgo(58),
    },
  });

  console.log(`  ✅ Certificates: 1 created`);

  // ─── Payments ──────────────────────────────────────────────────
  await prisma.payment.createMany({
    data: [
      { id: "p_1", userId: student1.id, courseId: c1.id, amount: 850000, status: "PAID", method: "زرین‌پال", paidAt: daysAgo(100), createdAt: daysAgo(100) },
      { id: "p_2", userId: student1.id, courseId: c2.id, amount: 1200000, status: "PAID", method: "بانک سامان", paidAt: daysAgo(40), createdAt: daysAgo(40) },
      { id: "p_3", userId: student1.id, courseId: c3.id, amount: 980000, status: "PAID", method: "زرین‌پال", paidAt: daysAgo(10), createdAt: daysAgo(10) },
      { id: "p_4", userId: student2.id, courseId: c1.id, amount: 850000, status: "PAID", method: "زرین‌پال", paidAt: daysAgo(50), createdAt: daysAgo(50) },
      { id: "p_5", userId: student3.id, courseId: c3.id, amount: 980000, status: "PENDING", method: "زرین‌پال", createdAt: daysAgo(5) },
    ],
  });

  console.log(`  ✅ Payments: 5 created`);

  // ─── Messages ──────────────────────────────────────────────────
  await prisma.message.createMany({
    data: [
      { id: "m_1", senderId: teacher1.id, receiverId: student1.id, body: "آفرین! گواهی دوره مبانی برای شما صادر شد. موفق باشی.", read: false, sentAt: daysAgo(57) },
      { id: "m_2", senderId: admin1.id, receiverId: student1.id, body: "به پلتفرم بصیر نو خوش آمدید. در صورت نیاز به راهنمایی در تماس باشید.", read: true, sentAt: daysAgo(100) },
    ],
  });

  console.log(`  ✅ Messages: 2 created`);
  console.log("\n🎉 Seed complete!");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

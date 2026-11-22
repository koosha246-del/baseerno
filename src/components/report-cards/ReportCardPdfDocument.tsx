import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { ensureCertificateFonts } from "@/components/certificates/pdfFonts";
import { toPersianDigits as faNumber } from "@/lib/format";

ensureCertificateFonts();

interface CourseRow {
  courseTitle: string;
  teacherName: string | null;
  progress: number;
  average: number | null;
  grades: Array<{
    score: number;
    feedback: string | null;
    gradedAt: string;
  }>;
}

interface Props {
  studentName: string;
  courses: CourseRow[];
  overallAverage: number | null;
  totalGrades: number;
  generatedAt: string;
}

const styles = StyleSheet.create({
  page: {
    flexDirection: "column",
    padding: 40,
    fontFamily: "Vazirmatn",
    direction: "rtl",
    fontSize: 11,
  },
  border: {
    position: "absolute",
    top: 18,
    left: 18,
    right: 18,
    bottom: 18,
    border: "2px solid #2563EB",
    borderRadius: 8,
  },
  innerBorder: {
    position: "absolute",
    top: 26,
    left: 26,
    right: 26,
    bottom: 26,
    border: "1px solid #2563EB30",
    borderRadius: 6,
  },
  header: {
    flexDirection: "column",
    alignItems: "center",
    marginBottom: 18,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1E3A5F",
    marginBottom: 6,
  },
  subtitle: { fontSize: 10, color: "#64748b" },
  meta: { flexDirection: "row", justifyContent: "space-between", marginBottom: 16 },
  metaItem: { flexDirection: "column" },
  metaLabel: { fontSize: 9, color: "#64748b", marginBottom: 2 },
  metaValue: { fontSize: 11, fontWeight: "bold", color: "#1E3A5F" },
  overall: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#EFF6FF",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  overallLabel: { fontSize: 12, color: "#1E3A5F" },
  overallValue: { fontSize: 16, fontWeight: "bold", color: "#2563EB" },
  courseCard: {
    flexDirection: "column",
    border: "1px solid #E2E8F0",
    borderRadius: 6,
    padding: 10,
    marginBottom: 10,
  },
  courseHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  courseTitle: { fontSize: 12, fontWeight: "bold", color: "#1E3A5F" },
  courseAvg: { fontSize: 11, fontWeight: "bold", color: "#2563EB" },
  courseSub: { fontSize: 9, color: "#64748b", marginBottom: 6 },
  gradeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTop: "1px solid #F1F5F9",
    paddingVertical: 3,
  },
  gradeScore: { fontSize: 10, fontWeight: "bold", color: "#1E3A5F", width: 70 },
  gradeFeedback: { fontSize: 9, color: "#475569", flex: 1 },
  gradeDate: { fontSize: 8, color: "#94a3b8", width: 70 },
  empty: { fontSize: 10, color: "#94a3b8" },
  footer: {
    position: "absolute",
    bottom: 28,
    left: 30,
    right: 30,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  footerText: { fontSize: 8, color: "#94a3b8" },
});

function faDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fa-IR", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * کارنامه — multi-course grade report rendered as an A4 PDF.
 * Mirrors the certificate document's visual language (blue double border,
 * Vazirmatn, RTL) so the two official documents look like one family.
 */
export function ReportCardPdfDocument({
  studentName,
  courses,
  overallAverage,
  totalGrades,
  generatedAt,
}: Props) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.border} />
        <View style={styles.innerBorder} />

        <View style={styles.header}>
          <Text style={styles.title}>کارنامه تحصیلی</Text>
          <Text style={styles.subtitle}>آموزشگاه زبان بصیر — Basir Language Academy</Text>
        </View>

        <View style={styles.meta}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>دانش‌آموز</Text>
            <Text style={styles.metaValue}>{studentName}</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>تاریخ صدور</Text>
            <Text style={styles.metaValue}>{faDate(generatedAt)}</Text>
          </View>
        </View>

        <View style={styles.overall}>
          <Text style={styles.overallLabel}>
            میانگین کل ({faNumber(totalGrades)} نمره — مقیاس ۲۰)
          </Text>
          <Text style={styles.overallValue}>
            {overallAverage === null ? "—" : faNumber(overallAverage)}
          </Text>
        </View>

        {courses.length === 0 ? (
          <Text style={styles.empty}>هنوز دوره‌ای برای نمایش وجود ندارد.</Text>
        ) : (
          courses.map((c) => (
            <View key={c.courseTitle} style={styles.courseCard}>
              <View style={styles.courseHead}>
                <Text style={styles.courseTitle}>{c.courseTitle}</Text>
                <Text style={styles.courseAvg}>
                  {c.average === null ? "بدون نمره" : `میانگین: ${faNumber(c.average)}`}
                </Text>
              </View>
              <Text style={styles.courseSub}>
                مدرس: {c.teacherName ?? "—"} · پیشرفت: {faNumber(c.progress)}٪
              </Text>
              {c.grades.length === 0 ? (
                <Text style={styles.empty}>نمره‌ای ثبت نشده.</Text>
              ) : (
                c.grades.map((g, i) => (
                  <View key={i} style={styles.gradeRow}>
                    <Text style={styles.gradeScore}>{faNumber(g.score)} / ۲۰</Text>
                    <Text style={styles.gradeFeedback}>{g.feedback ?? "—"}</Text>
                    <Text style={styles.gradeDate}>{faDate(g.gradedAt)}</Text>
                  </View>
                ))
              )}
            </View>
          ))
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            این کارنامه به‌صورت الکترونیکی صادر شده است.
          </Text>
          <Text style={styles.footerText}>baseerno.ir</Text>
        </View>
      </Page>
    </Document>
  );
}


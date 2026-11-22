/** Shared row shape for the student-reports UI (dates serialized as ISO). */
export interface ReportRow {
  id: string;
  teacherId: string;
  studentId: string;
  courseId: string | null;
  title: string;
  periodStart: string;
  periodEnd: string;
  summary: string;
  strengths: string[];
  focusAreas: string[];
  status: string;
  sentAt: string | null;
  seenAt: string | null;
  createdAt: string;
  student?: { id: string; name: string };
  course?: { id: string; title: string } | null;
  teacher?: { id: string; name: string };
}

export interface StudentOption {
  id: string;
  name: string;
}

export interface CourseOption {
  id: string;
  title: string;
}

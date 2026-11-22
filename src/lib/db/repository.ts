/**
 * Data repository — thin barrel that merges all domain repos.
 *
 * All callers import `repository` from this file; nothing changes in
 * consuming code. Each domain is a separate file under `./domains/`.
 */
import * as users from "./domains/users.repo";
import * as courses from "./domains/courses.repo";
import * as enrollments from "./domains/enrollments.repo";
import * as progress from "./domains/progress.repo";
import * as payments from "./domains/payments.repo";
import * as messages from "./domains/messages.repo";
import * as notifications from "./domains/notifications.repo";
import * as search from "./domains/search.repo";
import * as ai from "./domains/ai.repo";
import * as loadRuns from "./domains/load-runs.repo";
import * as homework from "./domains/homework.repo";
import * as teacherNotes from "./domains/teacher-notes.repo";
import * as announcements from "./domains/announcements.repo";
import * as schedule from "./domains/schedule.repo";
import * as sections from "./domains/sections.repo";
import * as quiz from "./domains/quiz.repo";
import * as reportCards from "./domains/report-cards.repo";
import * as studentReports from "./domains/student-reports.repo";

export const repository = {
  /* Users / Password Resets */
  ...users,
  /* Courses / Lessons */
  ...courses,
  /* Enrollments / Grades */
  ...enrollments,
  /* Lesson completion / progress percentage */
  ...progress,
  /* Payments / Certificates / Revenue */
  ...payments,
  /* Messages */
  ...messages,
  /* Notifications */
  ...notifications,
  /* Search */
  ...search,
  /* AI Tutor */
  ...ai,
  /* Load-test history */
  ...loadRuns,
  /* Homework + submissions */
  ...homework,
  /* Private teacher notes */
  ...teacherNotes,
  /* Global announcements */
  ...announcements,
  /* Weekly schedule + calendar */
  ...schedule,
  /* Course sections (فصل‌بندی) */
  ...sections,
  /* Lesson quizzes + attempts */
  ...quiz,
  /* Shareable report cards + aggregated grade data */
  ...reportCards,
  /* Teacher-authored termly progress reports */
  ...studentReports,
};

/** Repository type — shape of the merged domain object. */
export type Repository = typeof repository;

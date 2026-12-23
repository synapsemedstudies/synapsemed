import React from "react";
import { requireAdmin } from "@/lib/auth";
import { getAdminQuizzes } from "@/actions/quizzes";
import { AdminQuizzesManager } from "@/components/quizzes/admin-quizzes-manager";

export default async function AdminQuizzesPage() {
  await requireAdmin();
  const quizzes = await getAdminQuizzes();

  return <AdminQuizzesManager initialQuizzes={quizzes} />;
}

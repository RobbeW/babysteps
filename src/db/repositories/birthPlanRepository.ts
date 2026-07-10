import type { BirthPlanAnswer } from "@/data/schema";
import { db } from "@/db/database";

export type BirthPlanAnswerMap = Record<string, string>;

export async function getBirthPlanAnswers(): Promise<BirthPlanAnswer[]> {
  return db.birth_plan_answers.toArray();
}

export async function getBirthPlanAnswerMap(): Promise<BirthPlanAnswerMap> {
  const answers = await getBirthPlanAnswers();
  return Object.fromEntries(answers.map((answer) => [answer.question_id, answer.answer]));
}

export async function saveBirthPlanAnswer(questionId: string, answer: string) {
  const now = new Date().toISOString();

  if (answer.trim().length === 0) {
    await db.birth_plan_answers.delete(questionId);
    return;
  }

  await db.birth_plan_answers.put({
    question_id: questionId,
    answer,
    updated_at: now
  });
}

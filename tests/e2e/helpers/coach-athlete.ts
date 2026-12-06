// A signed-in athlete with coach access and a saved week, for browser specs of "Personalize
// with the coach". The week is given day by day (strength or run), so a spec can build a gym,
// hybrid or running-only user. Everything it makes starts with `prefix`; cleanUpCoachAthlete
// removes it.
import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import type { Client } from "pg";

const ORIGIN = "http://127.0.0.1:13100";
const PASSWORD = "Coach-athlete-browser-password-123!";
const IP_SUFFIX_LENGTH = 4;
const STRENGTH_MUSCLES = [
  "chest",
  "quadriceps",
  "lats",
  "hamstrings",
  "abdominals",
  "shoulders",
];

const EXERCISES_PER_DAY = 2;

export const STARTER_PLAN_NAME = "Starter week before the coach";
export const RUN_DAY_NAME = "Easy run";
export const RUN_DISTANCE_KM = 5;

export type WeekDay = "STRENGTH" | "RUN";

export async function seedCoachAthlete(
  page: Page,
  db: Client,
  prefix: string,
  options: { trainingMode: "GYM" | "RUNNING" | "BOTH"; week: WeekDay[] },
): Promise<string> {
  const email = `${prefix}@example.test`;
  // A separate sign-in rate-limit bucket, as the other specs use.
  await page.context().setExtraHTTPHeaders({
    "x-forwarded-for": `2001:db8:${randomUUID().slice(0, IP_SUFFIX_LENGTH)}::5`,
  });
  const signup = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: ORIGIN },
    data: { name: "Coach Athlete", email, password: PASSWORD },
  });
  expect(signup.ok()).toBe(true);
  // PRO alone counts only with active billing, so a running trial grants coach access.
  const {
    rows: [{ id: userId }],
  } = await db.query<{ id: string }>(
    `UPDATE "User" SET "emailVerified" = true, tier = 'PRO', "trialEndsAt" = now() + interval '7 days'
     WHERE email = $1 RETURNING id`,
    [email],
  );
  const exerciseIds = await Promise.all(
    STRENGTH_MUSCLES.map(async (muscle, index) => {
      const id = `${prefix}-ex-${index}`;
      await db.query(
        `INSERT INTO "Exercise" (id, name, level, equipment, category, "primaryMuscles", "secondaryMuscles", instructions, images, cues, "commonMistakes")
         VALUES ($1, $2, 'BEGINNER', 'body only', 'strength', $3, '{}', '{}', '{}', '{}', '{}')`,
        [id, `${prefix} move ${index}`, [muscle]],
      );
      return id;
    }),
  );
  await db.query(
    `INSERT INTO "Profile" ("userId", goal, level, "trainingMode", "daysPerWeek", equipment, "updatedAt")
     VALUES ($1, 'GENERAL_FITNESS', 'BEGINNER', $2::"TrainingMode", $3, '{}', now())`,
    [userId, options.trainingMode, options.week.length],
  );
  const {
    rows: [{ id: planId }],
  } = await db.query<{ id: number }>(
    `INSERT INTO "Plan" ("userId", name, source) VALUES ($1, $2, 'DEFAULT') RETURNING id`,
    [userId, STARTER_PLAN_NAME],
  );
  // Days are written one after another; the running count of strength days picks each one's exercises.
  await options.week.reduce(async (previous, kind, dayIndex) => {
    const strengthBefore = await previous;
    const {
      rows: [{ id: dayId }],
    } = await db.query<{ id: number }>(
      `INSERT INTO "PlanDay" ("planId", "dayIndex", name, kind) VALUES ($1, $2, $3, $4::"DayKind") RETURNING id`,
      [
        planId,
        dayIndex,
        kind === "RUN" ? RUN_DAY_NAME : `Starter day ${dayIndex + 1}`,
        kind,
      ],
    );
    if (kind === "RUN") {
      await db.query(
        `INSERT INTO "PlanRun" ("planDayId", type, "distanceKm") VALUES ($1, 'EASY', $2)`,
        [dayId, RUN_DISTANCE_KM],
      );
      return strengthBefore;
    }
    await Promise.all(
      Array.from({ length: EXERCISES_PER_DAY }, (_, order) =>
        db.query(
          `INSERT INTO "PlanExercise" ("planDayId", "exerciseId", "order", sets, reps, "restSeconds") VALUES ($1, $2, $3, 3, 10, 90)`,
          [
            dayId,
            exerciseIds[
              (strengthBefore * EXERCISES_PER_DAY + order) % exerciseIds.length
            ],
            order,
          ],
        ),
      ),
    );
    return strengthBefore + 1;
  }, Promise.resolve(0));

  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/account");
  return userId;
}

export async function cleanUpCoachAthlete(db: Client, prefix: string) {
  await db.query('DELETE FROM "User" WHERE email LIKE $1', [`${prefix}%`]);
  await db.query('DELETE FROM "Exercise" WHERE id LIKE $1', [`${prefix}-ex-%`]);
}

// The user's active week in order: the day's kind and name, with the run row if it has one.
export async function activeWeek(db: Client, userId: string) {
  const { rows } = await db.query<{
    plan: string;
    source: string;
    kind: string;
    name: string;
    type: string | null;
    distance: string | null;
  }>(
    `SELECT p.name AS plan, p.source, d.kind, d.name, r.type, r."distanceKm" AS distance
       FROM "Plan" p
       JOIN "PlanDay" d ON d."planId" = p.id
       LEFT JOIN "PlanRun" r ON r."planDayId" = d.id
      WHERE p."userId" = $1 AND p.active
      ORDER BY d."dayIndex"`,
    [userId],
  );
  return rows;
}

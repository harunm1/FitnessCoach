// Server Action for the coach style picker (#80, D57): the choice is a cookie on this device
// (no database column), set for the signed-in user only.
"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth/session";
import { PERSONAS, PERSONA_COOKIE } from "@/lib/coach/persona";

export type PersonaState =
  { status: "saved" } | { status: "error"; message: string };

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function setPersona(value: string): Promise<PersonaState> {
  await requireUser();
  const persona = PERSONAS.find((id) => id === value);
  if (!persona)
    return { status: "error", message: "Choose one of the coaching styles." };
  (await cookies()).set(PERSONA_COOKIE, persona, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  });
  revalidatePath("/coach");
  return { status: "saved" };
}

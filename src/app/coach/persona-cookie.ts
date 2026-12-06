// Reads the coach persona cookie (#80, D57). Falls back to the default for no cookie, a bad
// value, or a call outside a request, so a chat never fails because of this.
import { cookies } from "next/headers";
import {
  DEFAULT_PERSONA,
  PERSONA_COOKIE,
  parsePersona,
  type Persona,
} from "@/lib/coach/persona";

export async function readPersona(): Promise<Persona> {
  try {
    return parsePersona((await cookies()).get(PERSONA_COOKIE)?.value);
  } catch {
    return DEFAULT_PERSONA;
  }
}

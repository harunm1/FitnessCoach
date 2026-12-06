// The coaching style picker on the coach screen (#80, D57). The choice is saved as a cookie
// on this device and changes only how the next replies are worded.
"use client";

import { useState, useTransition } from "react";
import { PERSONAS, PERSONA_LABELS, type Persona } from "@/lib/coach/persona";
import { setPersona } from "./persona-action";

export default function PersonaPicker({ current }: { current: Persona }) {
  const [value, setValue] = useState<Persona>(current);
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState<{ text: string; failed: boolean } | null>(
    null,
  );
  return (
    <div className="grid gap-1 text-sm">
      <label className="grid gap-1 text-xs text-foreground/60">
        Coaching style
        <select
          className="h-10 border border-foreground/20 bg-white px-2 text-sm text-foreground"
          disabled={pending}
          onChange={(event) => {
            const next = event.target.value as Persona;
            const previous = value;
            setValue(next);
            startTransition(async () => {
              try {
                const result = await setPersona(next);
                if (result.status === "saved") {
                  setNote({
                    text: "Saved. Your next reply uses this style.",
                    failed: false,
                  });
                  return;
                }
                setValue(previous);
                setNote({ text: result.message, failed: true });
              } catch {
                setValue(previous);
                setNote({
                  text: "The style could not be saved. Try again.",
                  failed: true,
                });
              }
            });
          }}
          value={value}
        >
          {PERSONAS.map((persona) => (
            <option key={persona} value={persona}>
              {PERSONA_LABELS[persona]}
            </option>
          ))}
        </select>
      </label>
      <p className="m-0 text-xs leading-5 text-foreground/60">
        The style changes how the coach words its replies. Your plan and the
        safety rules stay the same.
      </p>
      {note && (
        <p
          className={`m-0 text-xs ${note.failed ? "text-red-800" : "text-foreground/70"}`}
          role={note.failed ? "alert" : "status"}
        >
          {note.text}
        </p>
      )}
    </div>
  );
}

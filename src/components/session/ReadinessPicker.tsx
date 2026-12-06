// The readiness choice on the next-workout screen (D56): feeling fine, tired, sore or short
// on time. It sits inside the Start form and posts as `readiness`; an empty value is "no
// choice". Plain radios, so it works without client script.
import { READINESS_LABELS, READINESS_LEVELS } from "@/lib/workout/readiness";

const OPTIONS = [
  { value: "", label: "Feeling fine" },
  ...READINESS_LEVELS.map((level) => ({
    value: level,
    label: READINESS_LABELS[level],
  })),
];

export default function ReadinessPicker() {
  return (
    <fieldset className="m-0 mb-4 border-0 p-0">
      <legend className="mb-2 text-sm font-semibold">
        How are you feeling today?
      </legend>
      <div className="flex flex-wrap gap-x-5 gap-y-1">
        {OPTIONS.map((option) => (
          <label
            className="inline-flex min-h-11 items-center gap-2 text-sm"
            key={option.label}
          >
            <input
              defaultChecked={option.value === ""}
              name="readiness"
              type="radio"
              value={option.value}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

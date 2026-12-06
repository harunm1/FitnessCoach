// #84, D61, D62: "What the coach remembers" lists the earlier pain reports, the stated
// preferences and the plan changes, and offers one Clear for all of them.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CoachMemory from "./CoachMemory";

const clear = async () => {};
const none = { reports: [], preferences: [], planChanges: [] };

describe("CoachMemory", () => {
  it("lists what the coach remembers, by kind, and offers to clear it", () => {
    const html = renderToStaticMarkup(
      <CoachMemory
        clearAction={clear}
        reports={["Pain reported on 2 Dec 2026 (chest, Bench Press)."]}
        preferences={["Said they dislike burpees on 4 Dec 2026."]}
        planChanges={[
          "3 Dec 2026: new plan from the coach, 4 training days a week.",
        ]}
      />,
    );
    expect(html).toContain("What the coach remembers");
    expect(html).toContain("Pain and warning signs");
    expect(html).toContain("Pain reported on 2 Dec 2026 (chest, Bench Press).");
    expect(html).toContain("What you said you like or avoid");
    expect(html).toContain("Said they dislike burpees on 4 Dec 2026.");
    expect(html).toContain("Plan changes");
    expect(html).toContain("new plan from the coach");
    expect(html).toContain("Clear what the coach remembers");
    expect(html).toContain('type="submit"');
    expect(html).toContain("still reads your current chat");
  });

  it("shows only the kinds that have something", () => {
    const html = renderToStaticMarkup(
      <CoachMemory
        clearAction={clear}
        {...none}
        preferences={["Said they like squats on 4 Dec 2026."]}
      />,
    );
    expect(html).toContain("What you said you like or avoid");
    expect(html).not.toContain("Pain and warning signs");
    expect(html).not.toContain("Plan changes");
    expect(html).toContain("Clear what the coach remembers");
  });

  it("says when there is nothing remembered and offers no clear button", () => {
    const html = renderToStaticMarkup(
      <CoachMemory clearAction={clear} {...none} />,
    );
    expect(html).toContain(
      "The coach remembers nothing from your chats or plans",
    );
    expect(html).not.toContain("Clear what the coach remembers");
    expect(html).toContain('role="status"');
  });
});

// #84, D61: "What the coach remembers" lists the earlier pain reports and offers Clear.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CoachMemory from "./CoachMemory";

const clear = async () => {};

describe("CoachMemory", () => {
  it("lists what the coach remembers and offers to clear it", () => {
    const html = renderToStaticMarkup(
      <CoachMemory
        clearAction={clear}
        reports={["Pain reported on 2 Dec 2026 (chest, Bench Press)."]}
      />,
    );
    expect(html).toContain("What the coach remembers");
    expect(html).toContain("Pain reported on 2 Dec 2026 (chest, Bench Press).");
    expect(html).toContain("Clear what the coach remembers");
    expect(html).toContain('type="submit"');
    expect(html).toContain("still reads your current chat");
  });

  it("says when there is nothing remembered and offers no clear button", () => {
    const html = renderToStaticMarkup(
      <CoachMemory clearAction={clear} reports={[]} />,
    );
    expect(html).toContain("The coach remembers no pain reports");
    expect(html).not.toContain("Clear what the coach remembers");
    expect(html).toContain('role="status"');
  });
});

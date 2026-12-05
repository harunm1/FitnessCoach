// @vitest-environment jsdom
// The deload week label on the plan view (D50, #226): the label, one plain sentence on
// why, and a way to skip it; nothing in an ordinary week.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const skipDeloadWeek = vi.hoisted(() => vi.fn());
vi.mock("@/app/session/deloadActions", () => ({ skipDeloadWeek }));
import { DELOAD_EFFORT_CUE, DELOAD_REASON } from "@/lib/plans/deloadWeek";
import DeloadBanner from "./DeloadBanner";

const WEEK_SIX = 6;
const SIX_WEEKS = 6;
const NO_WEEKS = 0;
const FIVE_WEEKS = 5;

const status = (
  over: Partial<Parameters<typeof DeloadBanner>[0]["status"]>,
) => ({
  week: WEEK_SIX,
  everyWeeks: SIX_WEEKS,
  isDeload: true,
  skipped: false,
  weeksUntilNext: NO_WEEKS,
  ...over,
});

afterEach(cleanup);

describe("DeloadBanner", () => {
  it("labels a deload week with one plain sentence on why and a skip button", () => {
    render(<DeloadBanner status={status({})} />);
    expect(screen.getByRole("heading", { name: "Deload week" })).toBeTruthy();
    expect(screen.getByText(DELOAD_REASON)).toBeTruthy();
    expect(screen.getByText(DELOAD_EFFORT_CUE)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Skip this deload" }),
    ).toBeTruthy();
  });

  it("says the deload was skipped, with no button to skip it again", () => {
    render(
      <DeloadBanner
        status={status({
          isDeload: false,
          skipped: true,
          weeksUntilNext: SIX_WEEKS,
        })}
      />,
    );
    // The skipped note. Matches "Deload skipped this week" and rejects "Deload week"
    // (https://regex101.com/?regex=deload%20skipped&flags=i).
    expect(screen.getByText(/deload skipped/i)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("leaves out the skip button when the caller says the week can no longer be skipped", () => {
    render(<DeloadBanner status={status({})} canSkip={false} />);
    expect(screen.getByRole("heading", { name: "Deload week" })).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows nothing in an ordinary week", () => {
    const { container } = render(
      <DeloadBanner
        status={status({ isDeload: false, weeksUntilNext: FIVE_WEEKS })}
      />,
    );
    expect(container.innerHTML).toBe("");
  });

  it("uses the theme's colour tokens, so it reads in light and dark", () => {
    const { container } = render(<DeloadBanner status={status({})} />);
    // Fixed colours would ignore the dark theme. Matches "bg-white" and "text-black"
    // and rejects "bg-foreground/5" (https://regex101.com/?regex=%5Cb(bg%7Ctext%7Cborder)-(white%7Cblack%7C%5Ba-z%5D%2B-%5Cd%7B2%2C3%7D)%5Cb).
    const fixedColour = /\b(bg|text|border)-(white|black|[a-z]+-\d{2,3})\b/;
    expect(container.innerHTML).not.toMatch(fixedColour);
  });
});

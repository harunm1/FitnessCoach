// @vitest-environment jsdom
// The top "Ask the coach" on the workout page (D66): a sheet on the same page with today's
// exercises and the existing exercise chat, plus a way to the full coach.
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/auth/account-theme", () => ({
  useAccountTheme: () => "dark",
}));
vi.mock("@/components/ExerciseCoachChat", () => ({
  default: ({ exerciseId, muscle }: { exerciseId: string; muscle: string }) => (
    <p>chat for {`${exerciseId}/${muscle}`}</p>
  ),
}));
import WorkoutCoachSheet from "./WorkoutCoachSheet";

const exercises = [
  { id: "bench", name: "Bench Press", muscle: "chest" },
  { id: "row", name: "Barbell Row", muscle: "lats" },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function open() {
  render(<WorkoutCoachSheet exercises={exercises} />);
  fireEvent.click(screen.getByRole("button", { name: "Ask the coach" }));
  return screen.findByRole("dialog");
}

describe("WorkoutCoachSheet", () => {
  it("shows only the button until it is opened", () => {
    render(<WorkoutCoachSheet exercises={exercises} />);
    expect(screen.getByRole("button", { name: "Ask the coach" })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens a dialog on the same page with the first exercise's chat", async () => {
    const dialog = await open();
    expect(
      within(dialog).getByRole("heading", { name: "Ask the coach" }),
    ).toBeTruthy();
    expect(within(dialog).getByText("chat for bench/chest")).toBeTruthy();
    expect(
      within(dialog)
        .getByRole("button", { name: "Bench Press" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("switches the chat to another exercise of the day and keeps the first one's chat", async () => {
    const dialog = await open();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Barbell Row" }),
    );
    const row = within(dialog).getByText("chat for row/lats");
    expect(row.parentElement?.hidden).toBe(false);
    const bench = within(dialog).getByText("chat for bench/chest");
    expect(bench.parentElement?.hidden).toBe(true);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Bench Press" }),
    );
    expect(bench.parentElement?.hidden).toBe(false);
  });

  it("keeps a link to the full coach", async () => {
    const dialog = await open();
    const link = within(dialog).getByRole("link", {
      name: "Open the full coach",
    });
    expect(link.getAttribute("href")).toBe("/coach");
  });

  it("is a bottom sheet on a phone and a right panel on a wide screen", async () => {
    expect((await open()).getAttribute("data-side")).toBe("bottom");
    cleanup();
    vi.stubGlobal(
      "matchMedia",
      (query: string) =>
        ({
          matches: true,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList,
    );
    expect((await open()).getAttribute("data-side")).toBe("right");
  });
});

// @vitest-environment jsdom
// Compare two progress photos the way a person would: pick one in each list (D63, #195).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import PhotoCompare from "./PhotoCompare";

const OLDER_KG = 84;
const NEWER_KG = 81.5;
const NEWER_ID = 2;
// Two photos, each named once in the earlier list and once in the later one.
const OPTION_COUNT = 4;

const older = {
  id: 1,
  url: "memory://progress/u1/older.webp?expires=300",
  takenAt: new Date("2026-10-01T15:00:00Z"),
  weightKg: OLDER_KG,
  note: null,
};
const newer = {
  id: NEWER_ID,
  url: "memory://progress/u1/newer.webp?expires=300",
  takenAt: new Date("2026-11-12T15:00:00Z"),
  weightKg: NEWER_KG,
  note: null,
};
const OLDER_TEXT = "Oct 1, 2026 · 84 kg";
const NEWER_TEXT = "Nov 12, 2026 · 81.5 kg";

afterEach(cleanup);

const choose = (label: string, id: number) =>
  fireEvent.change(screen.getByLabelText(label), {
    target: { value: String(id) },
  });

describe("PhotoCompare", () => {
  it("offers nothing to compare until there are two photos", () => {
    render(<PhotoCompare photos={[older]} />);
    expect(
      screen.queryByRole("heading", { name: "Compare two photos" }),
    ).toBeNull();
  });

  it("names each photo in both lists by its date and weight", () => {
    render(<PhotoCompare photos={[newer, older]} />);
    const options = screen
      .getAllByRole("option", { name: OLDER_TEXT })
      .concat(screen.getAllByRole("option", { name: NEWER_TEXT }));
    expect(options).toHaveLength(OPTION_COUNT);
  });

  it("shows nothing but the lists until both photos are chosen", () => {
    render(<PhotoCompare photos={[newer, older]} />);
    choose("Earlier photo", older.id);
    // The live region is on the page from the start, so a screen reader hears what lands in it.
    expect(screen.getByRole("status").textContent).toBe("");
    expect(screen.queryAllByRole("img")).toHaveLength(0);
  });

  it("shows the two photos side by side with the time and weight change", () => {
    render(<PhotoCompare photos={[newer, older]} />);
    choose("Earlier photo", older.id);
    choose("Later photo", newer.id);
    expect(screen.getByRole("status").textContent).toBe(
      "6 weeks apart · 2.5 kg lighter",
    );
    const images = screen.getAllByRole("img");
    expect(images.map((image) => image.getAttribute("alt"))).toEqual([
      "Progress photo from Oct 1, 2026, 84 kg",
      "Progress photo from Nov 12, 2026, 81.5 kg",
    ]);
    expect(images.map((image) => image.getAttribute("src"))).toEqual([
      older.url,
      newer.url,
    ]);
  });

  it("reads the same when the two are picked the wrong way round", () => {
    render(<PhotoCompare photos={[newer, older]} />);
    choose("Earlier photo", newer.id);
    choose("Later photo", older.id);
    expect(screen.getByRole("status").textContent).toBe(
      "6 weeks apart · 2.5 kg lighter",
    );
    expect(
      screen.getAllByRole("img").map((image) => image.getAttribute("src")),
    ).toEqual([older.url, newer.url]);
  });

  // Signed photo links last minutes (VIEW_LINK_SECONDS); a page left open longer shows broken
  // images, so the status says what to do instead of leaving two empty frames.
  it("says a photo link has expired when an image fails to load", () => {
    render(<PhotoCompare photos={[newer, older]} />);
    choose("Earlier photo", older.id);
    choose("Later photo", newer.id);
    fireEvent.error(screen.getAllByRole("img")[0]);
    expect(screen.getByRole("status").textContent).toContain(
      "A photo link has expired. Reload the page to see it.",
    );
  });

  it("asks for two different photos when the same one is chosen twice", () => {
    render(<PhotoCompare photos={[newer, older]} />);
    choose("Earlier photo", older.id);
    choose("Later photo", older.id);
    expect(screen.getByRole("status").textContent).toBe(
      "Choose two different photos.",
    );
    expect(screen.queryAllByRole("img")).toHaveLength(0);
  });

  it("shows weights in pounds for a pound account", () => {
    render(<PhotoCompare photos={[newer, older]} weightUnit="LB" />);
    choose("Earlier photo", older.id);
    choose("Later photo", newer.id);
    expect(screen.getByRole("status").textContent).toBe(
      "6 weeks apart · 5.5 lb lighter",
    );
  });
});

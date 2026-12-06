import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStorage } from "@/lib/storage/memory";

const { requireUser, findMany, findUnique, exerciseFindMany, storage } =
  vi.hoisted(() => ({
    requireUser: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    exerciseFindMany: vi.fn(),
    storage: { get: vi.fn() },
  }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({ requireUser }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    progressPhoto: { findMany },
    user: { findUnique },
    exercise: { findMany: exerciseFindMany },
  },
}));
vi.mock("@/lib/storage", () => ({ getPhotoStorage: storage.get }));
vi.mock("./actions", () => ({
  uploadProgressPhoto: vi.fn(),
  deleteProgressPhoto: vi.fn(),
}));
import ProgressPhotosPage, { photosToShow } from "./page";

async function render(show?: string) {
  return renderToStaticMarkup(
    await ProgressPhotosPage({ searchParams: Promise.resolve({ show }) }),
  );
}

const AVATAR =
  "profile/session-owner/0b9c1f0e-5d1a-4c5e-9f7a-2a1b3c4d5e6f.webp";

function photoRows(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    storageKey: `progress/session-owner/${index + 1}.webp`,
    takenAt: new Date("2026-11-12T17:00:00Z"),
    weightKg: null,
    note: null,
  }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  requireUser.mockResolvedValue({ id: "session-owner", name: "Free Demo" });
  findUnique.mockResolvedValue({
    image: null,
    weightUnit: "KG",
  });
  storage.get.mockReturnValue(new MemoryStorage());
  findMany.mockResolvedValue([]);
  exerciseFindMany.mockResolvedValue([]);
});

vi.mock("@/components/auth/sign-out-button", () => ({
  SignOutButton: () => <button type="button">Sign out</button>,
}));

describe("progress photos page", () => {
  it("offers the exercises, by name, to link a form photo to (D39)", async () => {
    exerciseFindMany.mockResolvedValue([
      { id: "Barbell_Squat", name: "Barbell Squat" },
    ]);
    expect(exerciseFindMany).not.toHaveBeenCalled();
    await render();
    expect(exerciseFindMany).toHaveBeenCalledWith({
      // The shared library and the signed-in user's own exercises only (D65, #281).
      where: { OR: [{ ownerId: null }, { ownerId: "session-owner" }] },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  });

  it("names the exercise on a form photo and adds nothing to a progress photo", async () => {
    findMany.mockResolvedValue([
      {
        ...photoRows(1)[0],
        id: 1,
        kind: "FORM",
        exercise: { name: "Barbell Squat" },
      },
      { ...photoRows(1)[0], id: 2, kind: "PROGRESS", exercise: null },
    ]);
    const html = await render();
    expect(html).toContain("Form photo · Barbell Squat");
    // The form's own radio label also says "Form photo"; a caption has the dot.
    expect(html.match(/Form photo ·/g)?.length).toBe(1);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          kind: true,
          exercise: { select: { name: true } },
        }),
      }),
    );
  });

  it("offers to compare two progress photos, and leaves form photos out of the lists (D63)", async () => {
    findMany.mockResolvedValue([
      {
        ...photoRows(1)[0],
        id: 1,
        kind: "PROGRESS",
        takenAt: new Date("2026-11-12T17:00:00Z"),
        exercise: null,
      },
      {
        ...photoRows(1)[0],
        id: 2,
        kind: "PROGRESS",
        takenAt: new Date("2026-10-01T17:00:00Z"),
        exercise: null,
      },
      {
        ...photoRows(1)[0],
        id: 3,
        kind: "FORM",
        takenAt: new Date("2026-09-05T17:00:00Z"),
        exercise: { name: "Barbell Squat" },
      },
    ]);
    const html = await render();
    expect(html).toContain("Compare two photos");
    expect(html).toContain("Earlier photo");
    // Each progress photo is listed twice, once per list; the form photo not at all.
    expect(html.split('<option value="1">').length - 1).toBe(2);
    expect(html).not.toContain('<option value="3">');
  });

  it("offers no comparison with only one progress photo", async () => {
    findMany.mockResolvedValue([
      { ...photoRows(1)[0], id: 1, kind: "PROGRESS", exercise: null },
      { ...photoRows(1)[0], id: 2, kind: "FORM", exercise: { name: "Squat" } },
    ]);
    expect(await render()).not.toContain("Compare two photos");
  });

  it("loads only the signed-in user's photos, newest first", async () => {
    await render();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "session-owner" },
        orderBy: { takenAt: "desc" },
      }),
    );
  });

  it("shows each photo through a signed link, with its details", async () => {
    findMany.mockResolvedValue([
      {
        id: 7,
        storageKey: "progress/session-owner/a.webp",
        takenAt: new Date("2026-11-12T17:00:00Z"),
        weightKg: { toString: () => "72.50" },
        note: "Week 4",
      },
    ]);
    const html = await render();
    expect(html).toContain(
      'src="memory://progress/session-owner/a.webp?expires=300"',
    );
    expect(html).toContain("72.5 kg");
    expect(html).toContain("Week 4");
    expect(html).toContain('value="7"');
    // Each photo opens full size (#16): a button named for its date and weight.
    expect(html).toMatch(
      /aria-label="Enlarge progress photo from Nov 12, 2026, 72\.5 kg"/,
    );
  });

  it("shows a photo's weight in pounds when the user chose pounds (D30)", async () => {
    findUnique.mockResolvedValue({ image: null, weightUnit: "LB" });
    findMany.mockResolvedValue([
      {
        id: 7,
        storageKey: "progress/session-owner/a.webp",
        takenAt: new Date("2026-11-12T17:00:00Z"),
        weightKg: { toString: () => "72.50" },
        note: null,
      },
    ]);
    const html = await render();
    expect(html).toContain("159.8 lb");
    expect(html).not.toContain("72.5 kg");
    expect(html).toContain("Weight (lb, optional)");
  });

  it("shows dates in Toronto time", async () => {
    findMany.mockResolvedValue([
      {
        id: 1,
        storageKey: "k",
        // 11 p.m. on 12 November in Toronto, already 13 November in UTC.
        takenAt: new Date("2026-11-13T04:00:00Z"),
        weightKg: null,
        note: null,
      },
    ]);
    const html = await render();
    expect(html).toContain("Nov 12, 2026");
    expect(html).not.toContain("Nov 13, 2026");
  });

  it("shows the signed-in user's name with an icon when there is no profile photo", async () => {
    const html = await render();
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: "session-owner" },
      select: { image: true, weightUnit: true },
    });
    expect(html).toContain("Free Demo");
    expect(html).toContain('data-testid="avatar-initial"');
  });

  it("shows the profile photo through a signed link when there is one", async () => {
    findUnique.mockResolvedValue({ image: AVATAR });
    const html = await render();
    expect(html).toContain(`src="memory://${AVATAR}?expires=300"`);
    expect(html).not.toContain('data-testid="avatar-initial"');
  });

  it("won't sign another user's photo saved as this user's image", async () => {
    findUnique.mockResolvedValue({
      image: "profile/someone-else/0b9c1f0e-5d1a-4c5e-9f7a-2a1b3c4d5e6f.webp",
    });
    const html = await render();
    expect(html).not.toContain("someone-else");
    expect(html).toContain('data-testid="avatar-initial"');
  });

  it("shows the first 24 photos and offers more when there are more", async () => {
    findMany.mockResolvedValue(photoRows(25));
    const html = await render();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 25 }),
    );
    expect(html.match(/<img/g)).toHaveLength(24);
    expect(html).toContain("Show more photos");
    expect(html).toContain('href="/progress/photos?show=48"');
  });

  it("shows more photos after Show more, and no button at the end", async () => {
    findMany.mockResolvedValue(photoRows(30));
    const html = await render("48");
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 49 }),
    );
    expect(html.match(/<img/g)).toHaveLength(30);
    expect(html).not.toContain("Show more photos");
  });

  it("labels each delete button with its photo's date", async () => {
    findMany.mockResolvedValue(photoRows(1));
    expect(await render()).toContain(
      'aria-label="Delete photo from Nov 12, 2026"',
    );
  });

  it("tells users how many photos they can keep", async () => {
    expect(await render()).toContain("you can keep up to 1,000 photos");
  });

  it("follows the saved theme and offers to switch it", async () => {
    const html = await render();
    // On the server the saved choice isn't known yet, so it follows the system.
    expect(html).toContain('data-theme="system"');
    expect(html).toContain('aria-label="Switch to dark mode"');
  });

  it("shows the nav bar with Photos as the current page", async () => {
    const html = await render();
    expect(html).toContain('<nav aria-label="Main"');
    expect(html).toContain('href="/progress"');
    expect(html).toMatch(
      /<a[^>]*aria-current="page"[^>]*href="\/progress\/photos"/,
    );
  });

  it("invites a first photo when there are none", async () => {
    expect(await render()).toContain("No photos yet.");
  });

  it("still offers the upload form when storage is unavailable", async () => {
    findMany.mockResolvedValue([
      {
        id: 1,
        storageKey: "k",
        takenAt: new Date(),
        weightKg: null,
        note: null,
      },
    ]);
    storage.get.mockImplementation(() => {
      throw new Error("Photo storage is not set up. Missing: R2_BUCKET");
    });
    const html = await render();
    expect(html).toContain("Photos can&#x27;t be shown right now.");
    expect(html).not.toContain("R2_BUCKET");
    expect(html).toContain('name="photo"');
    expect(html).toContain("Free Demo");
    expect(html).toContain('data-testid="avatar-initial"');
    expect(console.error).toHaveBeenCalledWith(
      "[photos] gallery: couldn't sign photo links",
      expect.objectContaining({ userId: "session-owner" }),
    );
  });

  it("does not render for a signed-out user", async () => {
    requireUser.mockRejectedValue(new Error("redirect:/sign-in"));
    await expect(render()).rejects.toThrow("redirect:/sign-in");
    expect(findMany).not.toHaveBeenCalled();
  });
});

describe("photosToShow", () => {
  it.each([
    [undefined, 24],
    ["48", 48],
    ["abc", 24],
    ["2.5", 24],
    ["-5", 24],
    ["10", 24],
    ["999999", 1000],
    [["72", "96"], 72],
  ])("turns %j into %i", (value, expected) => {
    expect(photosToShow(value)).toBe(expected);
  });
});

// @vitest-environment jsdom
// The exercise card (D44): a set table that hands each set to the offline queue, shows last
// time's set, starts pre-filled from the plan, and follows the pain check-in's stop rule.
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { enqueue, queueItems } = vi.hoisted(() => ({
  enqueue: vi.fn(),
  queueItems: { current: [] as unknown[] },
}));
vi.mock("@/lib/offline/sessionSetQueue", () => ({
  sessionSetQueue: { enqueue },
  useSessionSetQueue: () => ({
    items: queueItems.current,
    online: true,
    syncing: false,
    justSynced: false,
    failure: null,
  }),
}));
vi.mock("@/app/account/unit-actions", () => ({ setWeightUnit: vi.fn() }));
vi.mock("@/lib/alerts/browserAlert", () => ({
  unlockAudio: vi.fn(),
  alertRestEnded: vi.fn(),
}));
import { toKg } from "@/lib/units/convert";
import { EMPTY_BAR_LB } from "@/lib/workout/emptyLoad";
import ExerciseCard from "./ExerciseCard";

const base = {
  workoutId: 7,
  exerciseId: "bench",
  exerciseName: "Bench press",
  equipment: "barbell",
  primaryMuscle: "chest",
  plannedSets: 3,
  targetReps: 8,
  restSeconds: 90,
  serverSets: [],
  previous: [{ setNumber: 1, reps: 10, weightKg: "60" }],
  lastLoggedAtIso: null,
  serverNowIso: "2026-11-26T15:00:00.000Z",
  weightUnit: "KG" as const,
  suggestedWeightKg: 62.5,
};

beforeEach(() => {
  queueItems.current = [];
  enqueue.mockReset().mockResolvedValue(undefined);
  window.localStorage.clear();
});
afterEach(cleanup);

describe("ExerciseCard", () => {
  it("shows a row per planned set with last time's set and plan-filled boxes", () => {
    render(<ExerciseCard {...base} />);
    const table = screen.getByRole("table", { name: "Bench press sets" });
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    expect(within(table).getByText("60 kg × 10")).toBeTruthy();
    expect(screen.getByLabelText("Reps for set 1")).toHaveProperty(
      "value",
      "8",
    );
    // Set 1 starts at last time's weight; the others at the weight lifted lately.
    expect(screen.getByLabelText("Weight (kg) for set 1")).toHaveProperty(
      "value",
      "60",
    );
    expect(screen.getByLabelText("Weight (kg) for set 2")).toHaveProperty(
      "value",
      "62.5",
    );
  });

  it("only lets the next set be checked, and queues it with the typed values", async () => {
    render(<ExerciseCard {...base} />);
    expect(screen.getByRole("button", { name: "Log set 2" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.change(screen.getByLabelText("Reps for set 1"), {
      target: { value: "9" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Log set 1" }));
    });
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(enqueue.mock.calls[0][0]).toMatchObject({
      workoutId: 7,
      exerciseId: "bench",
      setNumber: 1,
      reps: 9,
      weightKg: "60",
      painDuringSession: null,
      painNextMorning: null,
    });
  });

  it("starts a body-only exercise with an empty weight box for added load", () => {
    render(<ExerciseCard {...base} equipment="body only" />);
    expect(screen.getByLabelText("Weight (kg) for set 1")).toHaveProperty(
      "value",
      "",
    );
    expect(screen.getByLabelText("Reps for set 1")).toBeTruthy();
  });

  it("adds a set up to six and removes only rows that are not logged", () => {
    render(<ExerciseCard {...base} />);
    const add = screen.getByRole("button", { name: "Add set" });
    [1, 2, 3].forEach(() => fireEvent.click(add));
    expect(screen.getAllByRole("row")).toHaveLength(7);
    expect(add).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("button", { name: "Remove set" }));
    expect(screen.getAllByRole("row")).toHaveLength(6);
  });

  it("shows logged sets as rows with the weight in the user's unit", () => {
    render(
      <ExerciseCard
        {...base}
        serverSets={[
          {
            id: 1,
            setNumber: 1,
            reps: 8,
            weightKg: "60",
            painDuringSession: null,
            painNextMorning: null,
          },
        ]}
      />,
    );
    expect(
      screen.getByRole("row", { name: "Set 1: 8 reps · 60 kg" }),
    ).toBeTruthy();
    expect(screen.getByText("Set 1 logged")).toBeTruthy();
  });

  it("sends the check-in with each set, so a stop-range score is stored and the server blocks the exercise", async () => {
    window.localStorage.setItem("fc.checkin.7", "7");
    render(<ExerciseCard {...base} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Log set 1" }));
    });
    expect(enqueue.mock.calls[0][0]).toMatchObject({ painNextMorning: 7 });
  });

  it("blocks the exercise once a stored set is in the stop range, and corrects it with today's check-in", async () => {
    render(
      <ExerciseCard
        {...base}
        serverSets={[
          {
            id: 1,
            setNumber: 1,
            reps: 8,
            weightKg: "61.37",
            painDuringSession: null,
            painNextMorning: 7,
          },
        ]}
        weightUnit="LB"
      />,
    );
    expect(screen.getByText(/Logging is blocked/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Log set 2" })).toHaveProperty(
      "disabled",
      true,
    );
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Correct logged set 1" }),
      );
    });
    // The stored weight goes back unchanged, not rounded to a plate step.
    expect(enqueue.mock.calls[0][0]).toMatchObject({
      setNumber: 1,
      weightKg: "61.37",
      painNextMorning: null,
    });
  });

  // Sets logged before #307 with no weight stay as logged when corrected: the empty-box rule
  // is for a fresh tick, and a stopped set has no box to fill.
  it.each(["barbell", "dumbbell"])(
    "corrects a stopped %s set that was stored with no weight and keeps it with no weight",
    async (equipment) => {
      render(
        <ExerciseCard
          {...base}
          equipment={equipment}
          serverSets={[
            {
              id: 1,
              setNumber: 1,
              reps: 8,
              weightKg: null,
              painDuringSession: null,
              painNextMorning: 7,
            },
          ]}
        />,
      );
      await act(async () => {
        fireEvent.click(
          screen.getByRole("button", { name: "Correct logged set 1" }),
        );
      });
      expect(enqueue.mock.calls[0][0]).toMatchObject({
        setNumber: 1,
        weightKg: null,
      });
      expect(screen.queryByText("Enter the load.")).toBeNull();
    },
  );

  it("refuses a check-in that is not a whole number from 0 to 10 instead of treating it as skipped", () => {
    window.localStorage.setItem("fc.checkin.7", "60");
    render(<ExerciseCard {...base} />);
    expect(screen.getByText(/whole number from 0 to 10/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Log set 1" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("prefills last time's weight exactly and converts typed pounds to kilograms for the queue", async () => {
    const view = render(
      <ExerciseCard
        {...base}
        previous={[{ setNumber: 1, reps: 10, weightKg: "62.3" }]}
      />,
    );
    expect(screen.getByLabelText("Weight (kg) for set 1")).toHaveProperty(
      "value",
      "62.3",
    );
    view.unmount();
    render(<ExerciseCard {...base} weightUnit="LB" />);
    fireEvent.change(screen.getByLabelText("Weight (lb) for set 1"), {
      target: { value: "135" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Log set 1" }));
    });
    expect(enqueue.mock.calls[0][0]).toMatchObject({ weightKg: "61.23" });
  });

  // An empty box on a barbell lift is the empty bar (45 lb, or 20 kg), never bodyweight (#298).
  it("logs the empty bar for a barbell set with the box empty, in pounds", async () => {
    render(<ExerciseCard {...base} weightUnit="LB" />);
    fireEvent.change(screen.getByLabelText("Weight (lb) for set 1"), {
      target: { value: "" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Log set 1" }));
    });
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(enqueue.mock.calls[0][0]).toMatchObject({
      setNumber: 1,
      weightKg: String(toKg(EMPTY_BAR_LB, "LB")),
    });
  });

  it("logs the 20 kg bar for a barbell set with the box empty, in kilograms", async () => {
    render(<ExerciseCard {...base} />);
    fireEvent.change(screen.getByLabelText("Weight (kg) for set 1"), {
      target: { value: "" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Log set 1" }));
    });
    expect(enqueue.mock.calls[0][0]).toMatchObject({ weightKg: "20" });
  });

  it("blocks a dumbbell set with the box empty and asks for the load", async () => {
    render(<ExerciseCard {...base} equipment="dumbbell" />);
    fireEvent.change(screen.getByLabelText("Weight (kg) for set 1"), {
      target: { value: "" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Log set 1" }));
    });
    expect(enqueue).not.toHaveBeenCalled();
    expect(screen.getByText("Enter the load.")).toBeTruthy();
  });

  it("still logs a body-only set with no weight", async () => {
    render(<ExerciseCard {...base} equipment="body only" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Log set 1" }));
    });
    expect(enqueue.mock.calls[0][0]).toMatchObject({ weightKg: null });
  });

  it("still logs a band set with no weight, as the box says Optional", async () => {
    render(
      <ExerciseCard
        {...base}
        equipment="bands"
        suggestedWeightKg={null}
        previous={[]}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Log set 1" }));
    });
    expect(enqueue.mock.calls[0][0]).toMatchObject({ weightKg: null });
  });

  it("does not grow the table when an added row is logged", () => {
    const logged = (setNumber: number) => ({
      id: setNumber,
      setNumber,
      reps: 8,
      weightKg: "60",
      painDuringSession: null,
      painNextMorning: null,
    });
    const view = render(<ExerciseCard {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "Add set" }));
    expect(screen.getAllByRole("row")).toHaveLength(5);
    view.rerender(
      <ExerciseCard {...base} serverSets={[1, 2, 3, 4].map(logged)} />,
    );
    expect(screen.getAllByRole("row")).toHaveLength(5);
  });

  it("lists a queued set as waiting to sync", () => {
    queueItems.current = [
      {
        clientId: "c1",
        workoutId: 7,
        exerciseId: "bench",
        setNumber: 1,
        reps: 8,
        weightKg: "60",
        painDuringSession: null,
        painNextMorning: null,
        queuedAt: 1,
        error: null,
      },
    ];
    render(<ExerciseCard {...base} />);
    expect(screen.getByText("Waiting to sync")).toBeTruthy();
  });

  it("keeps the rest choice per exercise and offers Off", () => {
    render(<ExerciseCard {...base} />);
    const select = screen.getByLabelText("Rest timer");
    expect(select).toHaveProperty("value", "90");
    fireEvent.change(select, { target: { value: "0" } });
    expect(window.localStorage.getItem("fc.rest.bench")).toBe("0");
  });

  it("shows the plates for the next set's weight on a barbell lift (D53)", () => {
    render(<ExerciseCard {...base} />);
    expect(screen.getByText("Plates and warm-up")).toBeTruthy();
    // Set 1 starts at last time's 60 kg: 20 kg a side on the 20 kg bar.
    expect(screen.getByText("Each side: 20 kg")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Weight (kg) for set 1"), {
      target: { value: "100" },
    });
    expect(screen.getByText("Each side: 25 + 15 kg")).toBeTruthy();
  });

  const logged = (setNumber: number) => ({
    id: setNumber,
    setNumber,
    reps: 8,
    weightKg: "60",
    painDuringSession: null,
    painNextMorning: null,
  });

  it("follows the next set once set 1 is logged", () => {
    render(<ExerciseCard {...base} serverSets={[logged(1)]} />);
    // Set 2 starts at the weight lifted lately, 62.5 kg: 20 + 1.25 kg a side.
    expect(screen.getByText("Each side: 20 + 1.25 kg")).toBeTruthy();
  });

  it("names pound plates on a pound card", () => {
    render(
      <ExerciseCard
        {...base}
        previous={[]}
        suggestedWeightKg={102.06}
        weightUnit="LB"
      />,
    );
    // 102.06 kg shows as 225 lb.
    expect(screen.getByText("Each side: 45 + 45 lb")).toBeTruthy();
  });

  it("hides the plate helper when every set is logged", () => {
    render(
      <ExerciseCard {...base} serverSets={[logged(1), logged(2), logged(3)]} />,
    );
    expect(screen.queryByText("Plates and warm-up")).toBeNull();
  });

  it("hides the plate helper while the exercise is blocked", () => {
    // A check-in that is not 0 to 10 blocks logging until it is fixed.
    window.localStorage.setItem("fc.checkin.7", "60");
    render(<ExerciseCard {...base} />);
    expect(screen.queryByText("Plates and warm-up")).toBeNull();
  });

  it("has no plate helper for a lift that is not on a barbell", () => {
    render(<ExerciseCard {...base} equipment="dumbbell" />);
    expect(screen.queryByText("Plates and warm-up")).toBeNull();
  });
});

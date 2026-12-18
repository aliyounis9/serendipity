import { goingLabel, joinStatus } from "@/plans/participation";
import type { Person, Plan } from "@/types/plan";

const organizer: Person = { id: "organizer-id", display_name: "Person 1", languages: [] };
const person2: Person = { id: "person-2-id", display_name: "Person 2", languages: [] };
const person3: Person = { id: "person-3-id", display_name: "Person 3", languages: [] };

const NOW = new Date("2030-01-01T12:00:00Z");
const LATER = "2030-01-01T23:00:00Z";
const EARLIER = "2030-01-01T09:00:00Z";

function plan(overrides: Partial<Plan> = {}): Plan {
  return {
    id: "plan-id",
    title: "Coffee",
    description: null,
    location: "Polk St",
    starts_at: LATER,
    max_participants: 3,
    organizer,
    participants: [organizer],
    created_at: "2029-12-31T10:00:00Z",
    ...overrides,
  };
}

const full = { participants: [organizer, person2, person3] };

describe("joinStatus", () => {
  test("someone signed in can join an upcoming plan with spots left", () => {
    expect(joinStatus(plan(), person2.id, NOW)).toBe("can_join");
  });

  test("someone signed out is asked to sign in", () => {
    expect(joinStatus(plan(), undefined, NOW)).toBe("sign_in");
  });

  test("the organizer is organizing, even when the plan is full or started", () => {
    expect(joinStatus(plan(), organizer.id, NOW)).toBe("organizing");
    expect(joinStatus(plan(full), organizer.id, NOW)).toBe("organizing");
    expect(joinStatus(plan({ starts_at: EARLIER }), organizer.id, NOW)).toBe("organizing");
  });

  test("someone in the plan is going, even when it's full", () => {
    expect(joinStatus(plan(full), person2.id, NOW)).toBe("going");
  });

  test("someone in a plan that started can't leave it", () => {
    const started = plan({ starts_at: EARLIER, participants: [organizer, person2] });

    expect(joinStatus(started, person2.id, NOW)).toBe("going_started");
  });

  test("a full plan is full for everyone else, signed in or not", () => {
    const fullWithoutPerson4 = plan(full);

    expect(joinStatus(fullWithoutPerson4, "person-4-id", NOW)).toBe("full");
    expect(joinStatus(fullWithoutPerson4, undefined, NOW)).toBe("full");
  });

  test("a plan that started can't be joined, signed in or not", () => {
    const started = plan({ starts_at: EARLIER });

    expect(joinStatus(started, person2.id, NOW)).toBe("started");
    expect(joinStatus(started, undefined, NOW)).toBe("started");
  });

  test("a plan starting right now counts as started", () => {
    expect(joinStatus(plan({ starts_at: NOW.toISOString() }), person2.id, NOW)).toBe("started");
  });
});

test("goingLabel counts the organizer", () => {
  expect(goingLabel(plan())).toBe("1 of 3 going");
  expect(goingLabel(plan(full))).toBe("3 of 3 going");
});

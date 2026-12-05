import type { Plan } from "@/types/plan";

export type JoinStatus =
  | "organizing"
  | "going"
  | "going_started"
  | "started"
  | "full"
  | "sign_in"
  | "can_join";

// What the plan screen offers the person looking at it. The backend enforces
// the same rules; this only decides what to show.
export function joinStatus(plan: Plan, userId: string | undefined, now = new Date()): JoinStatus {
  const hasStarted = new Date(plan.starts_at) <= now;

  if (userId === plan.organizer.id) {
    return "organizing";
  }
  if (plan.participants.some((person) => person.id === userId)) {
    return hasStarted ? "going_started" : "going";
  }
  if (hasStarted) {
    return "started";
  }
  if (plan.participants.length >= plan.max_participants) {
    return "full";
  }
  return userId ? "can_join" : "sign_in";
}

export function goingLabel(plan: Plan): string {
  return `${plan.participants.length} of ${plan.max_participants} going`;
}

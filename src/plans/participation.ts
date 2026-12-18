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
  if (isInPlan(plan, userId)) {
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

export function spotsLabel(plan: Plan): string {
  const left = plan.max_participants - plan.participants.length;
  if (left <= 0) {
    return "Full";
  }
  return left === 1 ? "1 spot left" : `${left} spots left`;
}

export function isInPlan(plan: Plan, userId: string | undefined): boolean {
  return plan.participants.some((person) => person.id === userId);
}

// Plans the person organizes or joined, and everything else. Both keep the
// API's order (soonest first).
export function splitPlans(plans: Plan[], userId: string | undefined): { mine: Plan[]; others: Plan[] } {
  return {
    mine: plans.filter((plan) => isInPlan(plan, userId)),
    others: plans.filter((plan) => !isInPlan(plan, userId)),
  };
}

export function initial(displayName: string): string {
  // Array.from, not charAt(0), so a name starting with an emoji isn't cut in half.
  return (Array.from(displayName.trim())[0] ?? "?").toUpperCase();
}

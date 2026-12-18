import { getAccessToken } from "@/auth/account";
import type { NewPlan, PlaceSuggestion, Plan } from "@/types/plan";
import type { Me, ProfileUpdate } from "@/types/profile";

// Set in .env.local for local development (see .env.example) and in Vercel's
// environment variables for the deployed site. When it's missing, plan
// features are turned off.
export const API_URL = process.env.EXPO_PUBLIC_API_URL || undefined;

// Long enough for the deployed server to wake up after being unused
// (about 27 seconds when measured).
const TIMEOUT_MS = 60_000;

export type ApiErrorKind =
  | "not_configured"
  | "network"
  | "unauthenticated"
  | "forbidden"
  | "validation"
  | "not_found"
  | "conflict"
  | "server";

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
    // For 422 responses: field name (e.g. "title") -> message.
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function fetchPlans(apiUrl = API_URL): Promise<Plan[]> {
  return request<Plan[]>(apiUrl, "/plans");
}

export function fetchPlan(id: string, apiUrl = API_URL): Promise<Plan> {
  return request<Plan>(apiUrl, `/plans/${encodeURIComponent(id)}`);
}

export function createPlan(plan: NewPlan, apiUrl = API_URL): Promise<Plan> {
  return request<Plan>(apiUrl, "/plans", { method: "POST", body: plan });
}

// Joining twice is fine: the server leaves you in and returns the plan.
export function joinPlan(id: string, apiUrl = API_URL): Promise<Plan> {
  return request<Plan>(apiUrl, `/plans/${encodeURIComponent(id)}/participants/me`, {
    method: "PUT",
  });
}

export function leavePlan(id: string, apiUrl = API_URL): Promise<Plan> {
  return request<Plan>(apiUrl, `/plans/${encodeURIComponent(id)}/participants/me`, {
    method: "DELETE",
  });
}

// Only the organizer can cancel. Everyone's joins are removed with the plan.
export function cancelPlan(id: string, apiUrl = API_URL): Promise<void> {
  return request<void>(apiUrl, `/plans/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// null means the user is signed in but hasn't set up a profile yet.
export async function fetchMe(apiUrl = API_URL): Promise<Me | null> {
  try {
    return await request<Me>(apiUrl, "/me");
  } catch (error) {
    if (error instanceof ApiError && error.kind === "not_found") {
      return null;
    }
    throw error;
  }
}

// True only when the server confirms there's no profile yet. If the check
// fails, sign-in carries on as usual instead of being blocked.
export async function needsProfileSetup(apiUrl = API_URL): Promise<boolean> {
  try {
    return (await fetchMe(apiUrl)) === null;
  } catch {
    return false;
  }
}

export function updateMe(profile: ProfileUpdate, apiUrl = API_URL): Promise<Me> {
  return request<Me>(apiUrl, "/me", { method: "PUT", body: profile });
}

// Location suggestions. Our backend calls Google, so the API key never
// reaches the app.
export function fetchPlaceSuggestions(query: string, apiUrl = API_URL): Promise<PlaceSuggestion[]> {
  return request<PlaceSuggestion[]>(apiUrl, `/places/autocomplete?q=${encodeURIComponent(query)}`);
}

// Called when the app opens, so the server is usually awake by the time
// someone has signed in and opens their plans. 
export function wakeServer(apiUrl = API_URL): void {
  if (!apiUrl) {
    return;
  }
  fetch(`${apiUrl}/health`).catch(() => {});
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
};

async function request<T>(
  apiUrl: string | undefined,
  path: string,
  { method = "GET", body }: RequestOptions = {},
): Promise<T> {
  if (!apiUrl) {
    throw new ApiError("not_configured", "Plans aren't available in this version of the app.");
  }

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  // Only sent to our own backend, which verifies it. Public endpoints just ignore it.
  const token = await getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Abort the request if the server doesn't answer, instead of waiting forever.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    // fetch only rejects when no response arrived: server down, no network,
    // CORS blocked, or our timeout.
    throw new ApiError(
      "network",
      "Couldn't reach the Serendipity server. If nobody has used it for a while, it takes up to a minute to start. Wait a moment, then try again.",
    );
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 204) {
    // No Content: the request worked and there's no body to read.
    return undefined as T;
  }
  if (response.ok) {
    return (await response.json()) as T;
  }
  if (response.status === 401) {
    // Missing, expired or rejected token. Retrying with the same one won't help.
    throw new ApiError("unauthenticated", "Please sign in to continue.");
  }
  // Our backend's 403 and 409 messages are written for users, e.g.
  // "Set up your profile…" or "This plan is full".
  if (response.status === 403) {
    const detail = await readDetail(response);
    throw new ApiError("forbidden", detail ?? "You don't have permission to do that.");
  }
  if (response.status === 409) {
    const detail = await readDetail(response);
    throw new ApiError("conflict", detail ?? "That can't be done right now.");
  }
  if (response.status === 422) {
    const body = await response.json().catch(() => null);
    throw new ApiError("validation", "Some fields need attention.", toFieldErrors(body));
  }
  if (response.status === 404) {
    throw new ApiError("not_found", "This plan doesn't exist or was cancelled.");
  }
  throw new ApiError("server", "Something went wrong on the server. Please try again.");
}

// FastAPI's error body: {"detail": "This plan is full"}
async function readDetail(response: Response): Promise<string | null> {
  const body = await response.json().catch(() => null);
  const detail = (body as { detail?: unknown } | null)?.detail;
  return typeof detail === "string" ? detail : null;
}

// FastAPI's 422 body: {"detail": [{"loc": ["body", "title"], "msg": "..."}]}
function toFieldErrors(body: unknown): Record<string, string> {
  const errors: Record<string, string> = {};
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (!Array.isArray(detail)) {
    return errors;
  }
  for (const item of detail) {
    const field = item?.loc?.at(-1);
    if (typeof field === "string" && typeof item.msg === "string") {
      // Pydantic prefixes custom validator messages with "Value error, ".
      errors[field] = item.msg.replace("Value error, ", "");
    }
  }
  return errors;
}

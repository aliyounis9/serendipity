import {
  ApiError,
  cancelPlan,
  createPlan,
  fetchMe,
  fetchPlaceSuggestions,
  fetchPlan,
  fetchPlans,
  joinPlan,
  leavePlan,
  needsProfileSetup,
  updateMe,
  wakeServer,
} from "@/api/client";
import { getAccessToken } from "@/auth/account";
import type { NewPlan, Plan } from "@/types/plan";
import type { Me } from "@/types/profile";

// Each test decides whether someone is signed in.
jest.mock("@/auth/account", () => ({ getAccessToken: jest.fn() }));
const getAccessTokenMock = jest.mocked(getAccessToken);

const API = "http://api.test";

const organizer = {
  id: "77b85c8d-baf3-434c-8ebd-01f187aa57f2",
  display_name: "Person 1",
  languages: ["en"],
};

const plan: Plan = {
  id: "881b7731-f31a-4dac-8d30-5acdd209a81b",
  title: "Coffee at Saint Frank",
  description: null,
  location: "2340 Polk St",
  starts_at: "2030-01-01T23:00:00Z",
  max_participants: 3,
  organizer,
  participants: [organizer],
  created_at: "2029-12-31T10:00:00Z",
};

const me: Me = {
  id: "77b85c8d-baf3-434c-8ebd-01f187aa57f2",
  email: "person1@example.com",
  display_name: "Person 1",
  bio: null,
  languages: ["en"],
};

const newPlan: NewPlan = {
  title: plan.title,
  description: null,
  location: plan.location,
  starts_at: plan.starts_at,
  max_participants: 3,
};

function respond(status: number, body: unknown) {
  return Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });
}

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
  getAccessTokenMock.mockReset();
  getAccessTokenMock.mockResolvedValue(null);
});

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error("expected the promise to reject");
}

describe("fetchPlans", () => {
  test("GETs /plans and returns the parsed list", async () => {
    fetchMock.mockReturnValue(respond(200, [plan]));

    await expect(fetchPlans(API)).resolves.toEqual([plan]);
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/plans");
  });

  test("fails with not_configured and sends nothing when there's no API URL", async () => {
    const error = await caught(fetchPlans(undefined));

    expect(error.kind).toBe("not_configured");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(getAccessTokenMock).not.toHaveBeenCalled();
  });

  test("turns an unreachable server into a network error", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await caught(fetchPlans(API));

    expect(error.kind).toBe("network");
    // The deployed server sleeps when unused, so tell people it may be starting.
    expect(error.message).toMatch(/up to a minute/);
  });

  test("waits up to 60 seconds, long enough for a sleeping server to wake up", async () => {
    jest.useFakeTimers();
    let aborted = false;
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => {
            aborted = true;
            reject(new Error("aborted"));
          });
        }),
    );

    const pending = caught(fetchPlans(API));
    await jest.advanceTimersByTimeAsync(30_000);
    expect(aborted).toBe(false);

    await jest.advanceTimersByTimeAsync(30_000);
    expect((await pending).kind).toBe("network");
    jest.useRealTimers();
  });

  test("turns a 500 into a server error", async () => {
    fetchMock.mockReturnValue(respond(500, { detail: "Internal Server Error" }));

    expect((await caught(fetchPlans(API))).kind).toBe("server");
  });
});

describe("fetchPlan", () => {
  test("GETs /plans/{id}", async () => {
    fetchMock.mockReturnValue(respond(200, plan));

    await expect(fetchPlan(plan.id, API)).resolves.toEqual(plan);
    expect(fetchMock.mock.calls[0][0]).toBe(`http://api.test/plans/${plan.id}`);
  });

  test("turns a 404 into not_found", async () => {
    fetchMock.mockReturnValue(respond(404, { detail: "Plan not found" }));

    expect((await caught(fetchPlan("missing", API))).kind).toBe("not_found");
  });
});

describe("createPlan", () => {
  test("POSTs the plan as JSON and returns the created plan", async () => {
    fetchMock.mockReturnValue(respond(201, plan));

    await expect(createPlan(newPlan, API)).resolves.toEqual(plan);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/plans");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init.body)).toEqual(newPlan);
  });

  test("maps a 422 response to errors per field", async () => {
    fetchMock.mockReturnValue(
      respond(422, {
        detail: [
          { loc: ["body", "title"], msg: "String should have at least 1 character" },
          { loc: ["body", "starts_at"], msg: "Value error, must be in the future" },
        ],
      }),
    );

    const error = await caught(createPlan(newPlan, API));

    expect(error.kind).toBe("validation");
    expect(error.fieldErrors).toEqual({
      title: "String should have at least 1 character",
      starts_at: "must be in the future",
    });
  });
});

describe("access token", () => {
  test("public requests still work when signed out, without an Authorization header", async () => {
    fetchMock.mockReturnValue(respond(200, [plan]));

    await expect(fetchPlans(API)).resolves.toEqual([plan]);
    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty("Authorization");
  });

  test("is sent as a Bearer token when signed in", async () => {
    getAccessTokenMock.mockResolvedValue("token-123");
    fetchMock.mockReturnValue(respond(201, plan));

    await createPlan(newPlan, API);

    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer token-123",
    });
  });

  test("is read again for every request, so a refreshed token is used", async () => {
    getAccessTokenMock.mockResolvedValueOnce("old-token").mockResolvedValueOnce("new-token");
    fetchMock.mockImplementation(() => respond(200, [plan]));

    await fetchPlans(API);
    await fetchPlans(API);

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer old-token");
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer new-token");
  });

  test("a 401 becomes unauthenticated", async () => {
    fetchMock.mockReturnValue(respond(401, { detail: "Not authenticated" }));

    const error = await caught(createPlan(newPlan, API));

    expect(error.kind).toBe("unauthenticated");
    expect(error.message).toBe("Please sign in to continue.");
  });

  test("a 403 becomes forbidden with the server's reason", async () => {
    fetchMock.mockReturnValue(
      respond(403, { detail: "Set up your profile before creating a plan" }),
    );

    const error = await caught(createPlan(newPlan, API));

    expect(error.kind).toBe("forbidden");
    expect(error.message).toBe("Set up your profile before creating a plan");
  });
});

describe("fetchMe", () => {
  test("GETs /me and returns the profile", async () => {
    getAccessTokenMock.mockResolvedValue("token-123");
    fetchMock.mockReturnValue(respond(200, me));

    await expect(fetchMe(API)).resolves.toEqual(me);
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/me");
  });

  test("returns null when the profile isn't set up yet", async () => {
    getAccessTokenMock.mockResolvedValue("token-123");
    fetchMock.mockReturnValue(respond(404, { detail: "Profile not set up" }));

    await expect(fetchMe(API)).resolves.toBeNull();
  });

  test("still fails when signed out", async () => {
    fetchMock.mockReturnValue(respond(401, { detail: "Not authenticated" }));

    expect((await caught(fetchMe(API))).kind).toBe("unauthenticated");
  });
});

describe("needsProfileSetup", () => {
  beforeEach(() => getAccessTokenMock.mockResolvedValue("token-123"));

  test("is true when the server says there's no profile", async () => {
    fetchMock.mockReturnValue(respond(404, { detail: "Profile not set up" }));

    await expect(needsProfileSetup(API)).resolves.toBe(true);
  });

  test("is false when the profile exists", async () => {
    fetchMock.mockReturnValue(respond(200, me));

    await expect(needsProfileSetup(API)).resolves.toBe(false);
  });

  test("is false when the server can't be reached, so sign-in isn't blocked", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(needsProfileSetup(API)).resolves.toBe(false);
  });

  test("is false when the server has an error", async () => {
    fetchMock.mockReturnValue(respond(500, {}));

    await expect(needsProfileSetup(API)).resolves.toBe(false);
  });
});

describe("updateMe", () => {
  test("PUTs the profile as JSON", async () => {
    getAccessTokenMock.mockResolvedValue("token-123");
    fetchMock.mockReturnValue(respond(200, me));
    const changes = { display_name: "Person 1", bio: "New in SF", languages: ["en", "es"] };

    await expect(updateMe(changes, API)).resolves.toEqual(me);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/me");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body)).toEqual(changes);
  });
});

describe("joining and leaving", () => {
  const joined: Plan = {
    ...plan,
    participants: [organizer, { id: "e2b1f0c4-5d6a-4b7c-8e9f-0a1b2c3d4e5f", display_name: "Person 2", languages: [] }],
  };

  test("joinPlan PUTs to the plan's participants/me with no body and returns the updated plan", async () => {
    getAccessTokenMock.mockResolvedValue("token-123");
    fetchMock.mockReturnValue(respond(200, joined));

    await expect(joinPlan(plan.id, API)).resolves.toEqual(joined);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`http://api.test/plans/${plan.id}/participants/me`);
    expect(init.method).toBe("PUT");
    expect(init.body).toBeUndefined();
    expect(init.headers).toEqual({ Authorization: "Bearer token-123" });
  });

  test("leavePlan sends DELETE to the same URL and returns the updated plan", async () => {
    getAccessTokenMock.mockResolvedValue("token-123");
    fetchMock.mockReturnValue(respond(200, plan));

    await expect(leavePlan(plan.id, API)).resolves.toEqual(plan);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`http://api.test/plans/${plan.id}/participants/me`);
    expect(init.method).toBe("DELETE");
  });

  test("cancelPlan sends DELETE to the plan and handles the empty 204 reply", async () => {
    getAccessTokenMock.mockResolvedValue("token-123");
    const json = jest.fn();
    fetchMock.mockReturnValue(Promise.resolve({ ok: true, status: 204, json }));

    await expect(cancelPlan(plan.id, API)).resolves.toBeUndefined();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`http://api.test/plans/${plan.id}`);
    expect(init.method).toBe("DELETE");
    expect(json).not.toHaveBeenCalled();
  });

  test("cancelling someone else's plan becomes forbidden with the server's reason", async () => {
    getAccessTokenMock.mockResolvedValue("token-123");
    fetchMock.mockReturnValue(respond(403, { detail: "Only the organizer can cancel this plan" }));

    const error = await caught(cancelPlan(plan.id, API));
    expect(error.kind).toBe("forbidden");
    expect(error.message).toBe("Only the organizer can cancel this plan");
  });

  test("a 409 becomes conflict with the server's reason", async () => {
    getAccessTokenMock.mockResolvedValue("token-123");
    fetchMock.mockReturnValue(respond(409, { detail: "This plan is full" }));

    const error = await caught(joinPlan(plan.id, API));

    expect(error.kind).toBe("conflict");
    expect(error.message).toBe("This plan is full");
  });

  test("a 409 without a readable reason still gets a message", async () => {
    getAccessTokenMock.mockResolvedValue("token-123");
    fetchMock.mockReturnValue(respond(409, null));

    expect((await caught(leavePlan(plan.id, API))).message).toBe("That can't be done right now.");
  });
});

describe("wakeServer", () => {
  test("calls /health without a token", async () => {
    fetchMock.mockReturnValue(respond(200, { status: "ok" }));

    wakeServer(API);

    expect(fetchMock).toHaveBeenCalledWith("http://api.test/health");
    expect(getAccessTokenMock).not.toHaveBeenCalled();
  });

  test("ignores a failure, since nobody is waiting for it", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    expect(() => wakeServer(API)).not.toThrow();
    await Promise.resolve();
  });

  test("does nothing when there's no API URL", () => {
    wakeServer(undefined);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("fetchPlaceSuggestions", () => {
  test("GETs /places/autocomplete with the query safely encoded", async () => {
    const suggestions = [{ name: "Ferry Building", address: "San Francisco, CA, USA" }];
    fetchMock.mockReturnValue(respond(200, suggestions));

    await expect(fetchPlaceSuggestions("Ferry & Co", API)).resolves.toEqual(suggestions);
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/places/autocomplete?q=Ferry%20%26%20Co");
  });

  test("turns the backend's 503 into a server error", async () => {
    fetchMock.mockReturnValue(respond(503, { detail: "Place suggestions are unavailable" }));

    expect((await caught(fetchPlaceSuggestions("ferry", API))).kind).toBe("server");
  });
});

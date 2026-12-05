import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";

import { authErrorMessage, getAccessToken, signIn, signUp } from "@/auth/account";
import { supabase } from "@/auth/supabase";

// Fake Supabase client. Each test sets what it returns.
jest.mock("@/auth/supabase", () => ({
  supabase: {
    auth: { signInWithPassword: jest.fn(), signUp: jest.fn(), signOut: jest.fn(), getSession: jest.fn() },
  },
}));

const auth = supabase!.auth as unknown as Record<
  "signInWithPassword" | "signUp" | "getSession",
  jest.Mock
>;

beforeEach(() => {
  jest.clearAllMocks();
});

test("signIn trims the email but not the password", async () => {
  auth.signInWithPassword.mockResolvedValue({ data: {}, error: null });

  await signIn("  person1@example.com ", " pass word ");

  expect(auth.signInWithPassword).toHaveBeenCalledWith({
    email: "person1@example.com",
    password: " pass word ",
  });
});

test("signIn with a wrong password throws a readable message", async () => {
  auth.signInWithPassword.mockResolvedValue({
    data: {},
    error: new AuthApiError("Invalid login credentials", 400, "invalid_credentials"),
  });

  await expect(signIn("person1@example.com", "wrong")).rejects.toThrow("Wrong email or password.");
});

test("signUp needs confirmation when Supabase returns no session", async () => {
  auth.signUp.mockResolvedValue({ data: { user: { id: "u1" }, session: null }, error: null });

  expect(await signUp("person1@example.com", "a-good-password")).toEqual({ needsConfirmation: true });
});

test("signUp doesn't need confirmation when Supabase signs the user in", async () => {
  auth.signUp.mockResolvedValue({
    data: { user: { id: "u1" }, session: { access_token: "t" } },
    error: null,
  });

  expect(await signUp("person1@example.com", "a-good-password")).toEqual({ needsConfirmation: false });
});

test("getAccessToken returns the current session's token", async () => {
  auth.getSession.mockResolvedValue({ data: { session: { access_token: "token-123" } }, error: null });

  expect(await getAccessToken()).toBe("token-123");
});

test("getAccessToken returns null when signed out", async () => {
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

  expect(await getAccessToken()).toBeNull();
});

describe("authErrorMessage", () => {
  test("network problems", () => {
    expect(authErrorMessage(new AuthRetryableFetchError("Failed to fetch", 0))).toMatch(
      /couldn't reach/i,
    );
  });

  test("unconfirmed email", () => {
    expect(
      authErrorMessage(new AuthApiError("Email not confirmed", 400, "email_not_confirmed")),
    ).toMatch(/confirm your email/i);
  });

  test("weak passwords keep Supabase's explanation", () => {
    const message = "Password should be at least 6 characters.";
    expect(authErrorMessage(new AuthApiError(message, 422, "weak_password"))).toBe(message);
  });

  test("rate limits", () => {
    expect(
      authErrorMessage(new AuthApiError("Rate limit", 429, "over_email_send_rate_limit")),
    ).toMatch(/too many attempts/i);
  });

  test("unknown codes and non-auth errors get a generic message", () => {
    const generic = "Something went wrong. Please try again.";
    expect(authErrorMessage(new AuthApiError("Boom", 500, "unexpected_failure"))).toBe(generic);
    expect(authErrorMessage(new Error("Boom"))).toBe(generic);
  });
});

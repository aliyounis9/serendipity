import { isAuthError, isAuthRetryableFetchError } from "@supabase/supabase-js";

import { supabase } from "@/auth/supabase";

// Errors are thrown with a message that can be shown to the user.

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await client().auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    throw new Error(authErrorMessage(error));
  }
}

export async function signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await client().auth.signUp({ email: email.trim(), password });
  if (error) {
    throw new Error(authErrorMessage(error));
  }
  // With email confirmation on, there's no session until the link is clicked.
  return { needsConfirmation: data.session === null };
}

// Supabase refreshes the session first if the access token has expired.
export async function getAccessToken(): Promise<string | null> {
  if (!supabase) {
    return null;
  }
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function signOut(): Promise<void> {
  const { error } = await client().auth.signOut();
  if (error) {
    throw new Error(authErrorMessage(error));
  }
}

export function authErrorMessage(error: unknown): string {
  if (isAuthRetryableFetchError(error)) {
    return "Couldn't reach the sign-in service. Check your connection and try again.";
  }
  if (!isAuthError(error)) {
    return "Something went wrong. Please try again.";
  }
  switch (error.code) {
    case "invalid_credentials":
      return "Wrong email or password.";
    case "email_not_confirmed":
      return "Confirm your email first. The link is in the email we sent you.";
    case "email_address_invalid":
      return "That email address doesn't look right.";
    case "user_already_exists":
      return "There's already an account with this email. Sign in instead.";
    case "weak_password":
      // Supabase's message says what the password is missing.
      return error.message;
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Wait a few minutes and try again.";
    default:
      return "Something went wrong. Please try again.";
  }
}

function client() {
  if (!supabase) {
    throw new Error("Sign-in isn't available in this version of the app.");
  }
  return supabase;
}

import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text } from "react-native";

import { needsProfileSetup } from "@/api/client";
import { signIn, signOut } from "@/auth/account";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { Field, Input } from "@/components/field";
import { Screen } from "@/components/screen";
import { colors, textStyles } from "@/constants/theme";

export default function SignInScreen() {
  const { isAvailable, isLoading, session } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isAvailable) {
    return (
      <Screen title="Sign in">
        <Text style={textStyles.body}>Sign-in isn&apos;t available in this version of the app.</Text>
      </Screen>
    );
  }

  if (isLoading) {
    return <Screen title="Sign in">{null}</Screen>;
  }

  // While submitting, keep the form up until we know where to go next.
  if (session && !isSubmitting) {
    return (
      <Screen title="Account">
        <Text style={textStyles.heading}>You&apos;re signed in</Text>
        <Text style={textStyles.body}>{session.user.email}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button title="Edit profile" onPress={() => router.push("/profile")} />
        <Button
          title="Sign out"
          variant="secondary"
          onPress={async () => {
            try {
              await signOut();
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : "Something went wrong.");
            }
          }}
        />
      </Screen>
    );
  }

  async function submit() {
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setIsSubmitting(true);
    try {
      await signIn(email, password);
      if (await needsProfileSetup()) {
        // Replace, so saving the profile goes back to where the person was
        // before signing in, e.g. the plan they wanted to join.
        router.replace("/profile");
      } else if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Screen title="Sign in">
      <Text style={textStyles.heading}>Welcome back</Text>
      <Text style={textStyles.body}>Sign in to see plans, join them, and make your own.</Text>

      <Field label="Email">
        <Input
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
        />
      </Field>

      <Field label="Password">
        <Input
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          // Lets password managers fill in the saved password.
          autoComplete="current-password"
          textContentType="password"
          onSubmitEditing={submit}
        />
      </Field>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        title={isSubmitting ? "One moment…" : "Sign in"}
        disabled={isSubmitting}
        onPress={submit}
      />
      <Button
        title="Create an account"
        variant="secondary"
        disabled={isSubmitting}
        onPress={() => router.replace("/sign-up")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: {
    fontSize: 14,
    color: colors.notice,
  },
});

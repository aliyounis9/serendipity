import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text } from "react-native";

import { signIn, signOut, signUp } from "@/auth/account";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { Field, Input } from "@/components/field";
import { Screen } from "@/components/screen";
import { colors, textStyles } from "@/constants/theme";

type Mode = "sign-in" | "sign-up";

export default function SignInScreen() {
  const { isAvailable, isLoading, session } = useAuth();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null);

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

  if (session) {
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

  if (confirmationSentTo) {
    return (
      <Screen title="Check your email">
        <Text style={textStyles.heading}>Confirm your email</Text>
        <Text style={textStyles.body}>
          We sent a link to {confirmationSentTo}. Open it to confirm your account, then come back
          and sign in.
        </Text>
        <Text style={textStyles.body}>Don&apos;t see it? Check your spam folder.</Text>
        <Button
          title="Back to sign in"
          onPress={() => {
            setConfirmationSentTo(null);
            setMode("sign-in");
          }}
        />
      </Screen>
    );
  }

  const isSignUp = mode === "sign-up";

  async function submit() {
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setIsSubmitting(true);
    try {
      if (isSignUp) {
        const { needsConfirmation } = await signUp(email, password);
        if (needsConfirmation) {
          setConfirmationSentTo(email.trim());
          setPassword("");
          return;
        }
      } else {
        await signIn(email, password);
      }
      if (router.canGoBack()) {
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
    <Screen title={isSignUp ? "Create account" : "Sign in"}>
      <Text style={textStyles.heading}>{isSignUp ? "Create your account" : "Welcome back"}</Text>
      <Text style={textStyles.body}>You need an account to create plans.</Text>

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
          // Lets password managers fill in or suggest a password.
          autoComplete={isSignUp ? "new-password" : "current-password"}
          textContentType={isSignUp ? "newPassword" : "password"}
          onSubmitEditing={submit}
        />
      </Field>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        title={isSubmitting ? "One moment…" : isSignUp ? "Create account" : "Sign in"}
        disabled={isSubmitting}
        onPress={submit}
      />
      <Button
        title={isSignUp ? "I already have an account" : "Create an account"}
        variant="secondary"
        disabled={isSubmitting}
        onPress={() => {
          setError(null);
          setMode(isSignUp ? "sign-in" : "sign-up");
        }}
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

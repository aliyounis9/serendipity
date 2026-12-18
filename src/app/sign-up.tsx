import { Redirect, router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text } from "react-native";

import { signUp } from "@/auth/account";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { Field, Input } from "@/components/field";
import { Screen } from "@/components/screen";
import { colors, textStyles } from "@/constants/theme";

export default function SignUpScreen() {
  const { isAvailable, isLoading, session } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null);

  if (!isAvailable) {
    return (
      <Screen title="Create account">
        <Text style={textStyles.body}>Sign-up isn&apos;t available in this version of the app.</Text>
      </Screen>
    );
  }

  if (isLoading) {
    return <Screen title="Create account">{null}</Screen>;
  }

  // Only for opening this screen while already signed in, as on sign-in.
  if (session && !isSubmitting) {
    return <Redirect href="/account" />;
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
        <Button title="Go to sign in" onPress={() => router.replace("/sign-in")} />
      </Screen>
    );
  }

  async function submit() {
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and a password.");
      return;
    }
    setIsSubmitting(true);
    try {
      const { needsConfirmation } = await signUp(email, password);
      if (needsConfirmation) {
        setConfirmationSentTo(email.trim());
        setPassword("");
        setIsSubmitting(false);
      } else {
        router.replace("/profile");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setIsSubmitting(false);
    }
  }

  return (
    <Screen title="Create account">
      <Text style={textStyles.heading}>Join Serendipity</Text>
      <Text style={textStyles.body}>
        With an account you can see who&apos;s going to plans, join them, and make your own.
      </Text>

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
          // Lets password managers suggest a strong password.
          autoComplete="new-password"
          textContentType="newPassword"
          onSubmitEditing={submit}
        />
      </Field>

      <Text style={textStyles.hint}>
        We&apos;ll email you a link to confirm your address. After that you&apos;ll set up a short
        profile.
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        title={isSubmitting ? "One moment…" : "Create account"}
        disabled={isSubmitting}
        onPress={submit}
      />
      <Button
        title="I already have an account"
        variant="secondary"
        disabled={isSubmitting}
        onPress={() => router.replace("/sign-in")}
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

import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text } from "react-native";

import { signOut } from "@/auth/account";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { colors, textStyles } from "@/constants/theme";

export default function AccountScreen() {
  const { isAvailable, isLoading, session } = useAuth();
  const [error, setError] = useState<string | null>(null);

  if (!isAvailable) {
    return (
      <Screen title="Profile">
        <Text style={textStyles.body}>Accounts aren&apos;t available in this version of the app.</Text>
      </Screen>
    );
  }

  if (isLoading) {
    return <Screen title="Profile">{null}</Screen>;
  }

  if (!session) {
    return (
      <Screen title="Profile">
        <Text style={textStyles.heading}>You&apos;re not signed in</Text>
        <Text style={textStyles.body}>
          With an account you can see who&apos;s going to plans, join them, and make your own.
        </Text>
        <Button title="Sign in" onPress={() => router.push("/sign-in")} />
        <Button
          title="Create an account"
          variant="secondary"
          onPress={() => router.push("/sign-up")}
        />
      </Screen>
    );
  }

  return (
    <Screen title="Profile">
      <Text style={textStyles.heading}>You&apos;re signed in</Text>
      <Text style={textStyles.body}>{session.user.email}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title="Edit profile" onPress={() => router.push("/profile")} />
      <Button
        title="Sign out"
        variant="secondary"
        onPress={async () => {
          setError(null);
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

const styles = StyleSheet.create({
  error: {
    fontSize: 14,
    color: colors.notice,
  },
});

import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text } from "react-native";

import { ApiError, fetchMe, updateMe } from "@/api/client";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { Field, Input } from "@/components/field";
import { Screen } from "@/components/screen";
import { colors, textStyles } from "@/constants/theme";

// Same limits as DisplayName and Bio in backend/app/schemas.py.
const LIMITS = { displayName: 50, bio: 200 };

type ProfileErrors = { display_name?: string; bio?: string };

export default function ProfileScreen() {
  const { isLoading: isAuthLoading, session } = useAuth();
  // The user id, not the session: the session object changes on every token
  // refresh, which would reload the profile and wipe unsaved edits.
  const userId = session?.user.id;

  const [isLoaded, setIsLoaded] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!userId) {
      return;
    }
    let isCurrent = true;
    fetchMe()
      .then((me) => {
        if (!isCurrent) return;
        if (me) {
          setDisplayName(me.display_name);
          setBio(me.bio ?? "");
          setIsNew(false);
        }
        setIsLoaded(true);
      })
      .catch((caught) => {
        if (isCurrent) {
          setLoadError(caught instanceof ApiError ? caught.message : "Something went wrong.");
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [userId, attempt]);

  async function save() {
    setSubmitError(null);
    const name = displayName.trim();
    if (!name) {
      setErrors({ display_name: "Enter a display name." });
      return;
    }
    setErrors({});
    setIsSaving(true);
    try {
      await updateMe({ display_name: name, bio: bio.trim() || null });
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.kind === "validation") {
        setErrors(caught.fieldErrors);
      }
      setSubmitError(caught instanceof ApiError ? caught.message : "Something went wrong.");
    } finally {
      setIsSaving(false);
    }
  }

  if (isAuthLoading) {
    return <Screen title="Profile">{null}</Screen>;
  }

  if (!session) {
    return (
      <Screen title="Profile">
        <Text style={textStyles.body}>Sign in to set up your profile.</Text>
        <Button title="Sign in" onPress={() => router.push("/sign-in")} />
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen title="Profile">
        <Text style={textStyles.body}>{loadError}</Text>
        <Button
          title="Try again"
          variant="secondary"
          onPress={() => {
            setLoadError(null);
            setAttempt((n) => n + 1);
          }}
        />
      </Screen>
    );
  }

  if (!isLoaded) {
    return (
      <Screen title="Profile">
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      </Screen>
    );
  }

  return (
    <Screen title="Profile">
      <Text style={textStyles.heading}>{isNew ? "Set up your profile" : "Edit your profile"}</Text>
      <Text style={textStyles.body}>
        Your display name is shown on plans you create, so people know who&apos;s organizing.
      </Text>

      <Field label="Display name" error={errors.display_name}>
        <Input
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="Your name"
          maxLength={LIMITS.displayName}
          autoComplete="name"
          textContentType="name"
        />
      </Field>

      <Field label="Bio (optional)" error={errors.bio}>
        <Input
          value={bio}
          onChangeText={setBio}
          placeholder="New in SF, into hikes and coffee"
          maxLength={LIMITS.bio}
          multiline
          style={styles.multiline}
        />
      </Field>

      {submitError ? <Text style={styles.error}>{submitError}</Text> : null}
      <Button title={isSaving ? "Saving…" : "Save"} disabled={isSaving} onPress={save} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: {
    marginTop: 24,
  },
  multiline: {
    minHeight: 88,
    textAlignVertical: "top",
  },
  error: {
    fontSize: 14,
    color: colors.notice,
  },
});

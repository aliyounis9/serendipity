import { router } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ApiError, fetchMe, updateMe } from "@/api/client";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { Field, Input } from "@/components/field";
import { Loading } from "@/components/loading";
import { Screen } from "@/components/screen";
import { colors, textStyles } from "@/constants/theme";
import { LANGUAGES, MAX_LANGUAGES, toggleLanguage } from "@/profiles/languages";

// Same limits as DisplayName and Bio in backend/app/schemas.py.
const LIMITS = { displayName: 50, bio: 200 };

type ProfileErrors = { display_name?: string; bio?: string; languages?: string };

export default function ProfileScreen() {
  const { isLoading: isAuthLoading, session } = useAuth();
  // The user id, not the session: the session object changes on every token
  // refresh, which would reload the profile and wipe unsaved edits.
  const userId = session?.user.id;

  const [isLoaded, setIsLoaded] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [languages, setLanguages] = useState<string[]>([]);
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
          setLanguages(me.languages);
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
      await updateMe({ display_name: name, bio: bio.trim() || null, languages });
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
        <Loading />
      </Screen>
    );
  }

  return (
    <Screen title="Profile">
      <Text style={textStyles.heading}>{isNew ? "Set up your profile" : "Edit your profile"}</Text>
      <Text style={textStyles.body}>
        Your display name and languages are shown to people in the same plans.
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

      <Field label={`Languages you speak (up to ${MAX_LANGUAGES})`} error={errors.languages}>
        <View style={styles.chips}>
          {LANGUAGES.map(({ code, name }) => {
            const selected = languages.includes(code);
            return (
              <Chip
                key={code}
                label={name}
                selected={selected}
                disabled={!selected && languages.length >= MAX_LANGUAGES}
                onPress={() => setLanguages((current) => toggleLanguage(current, code))}
              />
            );
          })}
        </View>
      </Field>

      {submitError ? <Text style={styles.error}>{submitError}</Text> : null}
      <Button title={isSaving ? "Saving…" : "Save"} disabled={isSaving} onPress={save} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  multiline: {
    minHeight: 88,
    textAlignVertical: "top",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  error: {
    fontSize: 14,
    color: colors.notice,
  },
});

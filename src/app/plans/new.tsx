import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { ApiError, createPlan, fetchMe } from "@/api/client";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { DateTimeInput } from "@/components/date-time-input";
import { Field, Input } from "@/components/field";
import { LocationInput } from "@/components/location-input";
import { OptionRow } from "@/components/option-row";
import { Screen } from "@/components/screen";
import { colors, textStyles } from "@/constants/theme";
import {
  apiFieldToFormField,
  formatDateTime,
  EARLIEST_START,
  LATEST_START,
  LIMITS,
  parsePlanDateTime,
  todayInSanFrancisco,
  validatePlanForm,
  type PlanForm,
  type PlanFormErrors,
} from "@/plans/form";
import type { Plan } from "@/types/plan";

const GROUP_SIZES = [2, 3, 4, 5];

export default function CreatePlanScreen() {
  const { isAvailable, isLoading: isAuthLoading, session } = useAuth();
  const userId = session?.user.id;
  const [profileCheck, setProfileCheck] = useState<{ userId: string; hasProfile: boolean } | null>(
    null,
  );
  const [profileError, setProfileError] = useState<string | null>(null);

  const checkProfile = useCallback(async () => {
    if (!userId) {
      return;
    }
    setProfileError(null);
    try {
      const me = await fetchMe();
      setProfileCheck({ userId, hasProfile: me !== null });
    } catch (caught) {
      setProfileError(caught instanceof ApiError ? caught.message : "Something went wrong.");
    }
  }, [userId]);

  // Checked every time the screen comes into view, so coming back from the
  // profile screen shows the form.
  useFocusEffect(
    useCallback(() => {
      checkProfile();
    }, [checkProfile]),
  );

  const [form, setForm] = useState<PlanForm>(() => ({
    title: "",
    description: "",
    location: "",
    date: todayInSanFrancisco(),
    time: "",
    maxParticipants: null,
  }));
  const [errors, setErrors] = useState<PlanFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [created, setCreated] = useState<Plan | null>(null);

  function update(changes: Partial<PlanForm>) {
    setForm((current) => ({ ...current, ...changes }));
  }

  async function submit() {
    setSubmitError(null);
    const result = validatePlanForm(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      setCreated(await createPlan(result.plan));
    } catch (caught) {
      if (caught instanceof ApiError && caught.kind === "validation") {
        // Show the server's validation messages next to the matching fields.
        const serverErrors: PlanFormErrors = {};
        for (const [field, message] of Object.entries(caught.fieldErrors)) {
          const formField = apiFieldToFormField(field);
          if (formField) serverErrors[formField] = message;
        }
        setErrors(serverErrors);
      }
      setSubmitError(caught instanceof ApiError ? caught.message : "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (created) {
    return (
      <Screen title="Plan created">
        <Text style={textStyles.heading}>Your plan is live</Text>
        <Text style={textStyles.body}>
          {created.title} · {formatDateTime(created.starts_at)}
        </Text>
        <Text style={textStyles.body}>Others can now find it in Explore Plans.</Text>
        <Button
          title="View plan"
          onPress={() => router.replace({ pathname: "/plans/[id]", params: { id: created.id } })}
        />
        <Button title="Explore plans" variant="secondary" onPress={() => router.replace("/plans")} />
      </Screen>
    );
  }

  if (!isAvailable) {
    return (
      <Screen title="Create a Plan">
        <Text style={textStyles.body}>
          Creating plans needs an account, and sign-in isn&apos;t available in this version of the
          app.
        </Text>
      </Screen>
    );
  }

  if (!session) {
    return (
      <Screen title="Create a Plan">
        {isAuthLoading ? null : (
          <>
            <Text style={textStyles.heading}>Sign in to create a plan</Text>
            <Text style={textStyles.body}>
              Plans show who&apos;s organizing, so you need an account first.
            </Text>
            <Button title="Sign in" onPress={() => router.push("/sign-in")} />
          </>
        )}
      </Screen>
    );
  }

  if (profileError) {
    return (
      <Screen title="Create a Plan">
        <Text style={textStyles.body}>{profileError}</Text>
        <Button title="Try again" variant="secondary" onPress={checkProfile} />
      </Screen>
    );
  }

  if (!profileCheck || profileCheck.userId !== userId) {
    return (
      <Screen title="Create a Plan">
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      </Screen>
    );
  }

  if (!profileCheck.hasProfile) {
    return (
      <Screen title="Create a Plan">
        <Text style={textStyles.heading}>Set up your profile</Text>
        <Text style={textStyles.body}>
          Add a display name first. It&apos;s shown on your plans so people know who&apos;s
          organizing.
        </Text>
        <Button title="Set up profile" onPress={() => router.push("/profile")} />
      </Screen>
    );
  }

  const preview = parsePlanDateTime(form.date, form.time);

  return (
    <Screen title="Create a Plan">
      <Text style={textStyles.heading}>Bring people together</Text>

      <Field label="Title" error={errors.title}>
        <Input
          value={form.title}
          onChangeText={(title) => update({ title })}
          placeholder="Sunset walk at Crissy Field"
          maxLength={LIMITS.title}
        />
      </Field>

      <Field label="Description (optional)" error={errors.description}>
        <Input
          value={form.description}
          onChangeText={(description) => update({ description })}
          placeholder="What you'll do, what to bring"
          maxLength={LIMITS.description}
          multiline
          style={styles.multiline}
        />
      </Field>

      <Field label="Location" error={errors.location}>
        <LocationInput
          value={form.location}
          onChange={(location) => update({ location })}
          placeholder="Search for a place, e.g. Ferry Building"
          maxLength={LIMITS.location}
        />
      </Field>

      <View style={styles.row}>
        <Field label="Date" error={errors.date} style={styles.rowItem}>
          <DateTimeInput
            mode="date"
            value={form.date}
            onChange={(date) => update({ date })}
            min={todayInSanFrancisco()}
          />
        </Field>
        <Field label="Time" error={errors.time} style={styles.rowItem}>
          <DateTimeInput
            mode="time"
            value={form.time}
            onChange={(time) => update({ time })}
            min={EARLIEST_START}
            max={LATEST_START}
            stepMinutes={15}
          />
        </Field>
      </View>
      <Text style={textStyles.hint}>
        San Francisco time · plans can start {EARLIEST_START}–{LATEST_START}
      </Text>
      {preview ? <Text style={textStyles.hint}>Starts {formatDateTime(preview)}</Text> : null}

      <Field label="Group size, including you" error={errors.maxParticipants}>
        {GROUP_SIZES.map((size) => (
          <OptionRow
            key={size}
            kind="radio"
            label={`${size} people`}
            selected={form.maxParticipants === size}
            onPress={() => update({ maxParticipants: size })}
          />
        ))}
      </Field>

      {submitError ? <Text style={styles.error}>{submitError}</Text> : null}
      <Button
        title={isSubmitting ? "Creating…" : "Create plan"}
        disabled={isSubmitting}
        onPress={submit}
      />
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
  row: {
    flexDirection: "row",
    gap: 12,
  },
  rowItem: {
    flex: 1,
  },
  error: {
    fontSize: 14,
    color: colors.notice,
  },
});

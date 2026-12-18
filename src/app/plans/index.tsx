import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { ApiError, fetchPlans } from "@/api/client";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { colors, textStyles } from "@/constants/theme";
import { formatDateTime } from "@/plans/form";
import { goingLabel } from "@/plans/participation";
import type { Plan } from "@/types/plan";

export default function ExplorePlansScreen() {
  const { isAvailable, isLoading: isAuthLoading, session } = useAuth();
  const userId = session?.user.id;
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const loadPlans = useCallback(async () => {
    if (!userId) {
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      setPlans(await fetchPlans());
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Something went wrong.");
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  // Reload every time this screen comes into view, so a plan created on the
  // Create screen shows up when coming back.
  useFocusEffect(
    useCallback(() => {
      loadPlans();
    }, [loadPlans]),
  );

  if (!isAvailable) {
    return (
      <Screen title="Explore Plans">
        <Text style={textStyles.body}>
          Seeing plans needs an account, and sign-in isn&apos;t available in this version of the
          app.
        </Text>
      </Screen>
    );
  }

  if (!session) {
    return (
      <Screen title="Explore Plans">
        {isAuthLoading ? null : (
          <>
            <Text style={textStyles.heading}>Sign in to see plans</Text>
            <Text style={textStyles.body}>
              Plans show who&apos;s going and where they&apos;ll meet, so only people with an
              account can see them.
            </Text>
            <Button title="Sign in" onPress={() => router.push("/sign-in")} />
          </>
        )}
      </Screen>
    );
  }

  return (
    <Screen title="Explore Plans">
      <Text style={textStyles.heading}>Upcoming plans</Text>
      <Text style={textStyles.body}>Plans people have created, soonest first.</Text>

      {error ? (
        <View style={styles.message}>
          <Text style={textStyles.body}>{error}</Text>
          <Button title="Try again" variant="secondary" onPress={loadPlans} />
        </View>
      ) : plans === null ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : plans.length === 0 ? (
        <View style={styles.message}>
          <Text style={textStyles.body}>No upcoming plans yet.</Text>
          <Button title="Create a plan" onPress={() => router.push("/plans/new")} />
        </View>
      ) : (
        <>
          {plans.map((plan) => (
            <PlanListItem key={plan.id} plan={plan} />
          ))}
          <View style={styles.actions}>
            <Button
              title={isLoading ? "Refreshing…" : "Refresh"}
              variant="secondary"
              disabled={isLoading}
              onPress={loadPlans}
              style={styles.action}
            />
            <Button
              title="Create a plan"
              onPress={() => router.push("/plans/new")}
              style={styles.action}
            />
          </View>
        </>
      )}
    </Screen>
  );
}

function PlanListItem({ plan }: { plan: Plan }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: "/plans/[id]", params: { id: plan.id } })}
      style={styles.card}
    >
      <Text style={styles.time}>{formatDateTime(plan.starts_at)}</Text>
      <Text style={styles.title}>{plan.title}</Text>
      <Text style={textStyles.body}>{plan.location}</Text>
      <Text style={textStyles.hint}>{goingLabel(plan)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loading: {
    marginTop: 24,
  },
  message: {
    gap: 4,
    marginTop: 8,
  },
  card: {
    gap: 4,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  time: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.accent,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
  },
  action: {
    flex: 1,
  },
});

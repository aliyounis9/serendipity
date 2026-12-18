import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ApiError, fetchPlans } from "@/api/client";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { Loading } from "@/components/loading";
import { PlanCard } from "@/components/plan-card";
import { Screen } from "@/components/screen";
import { textStyles } from "@/constants/theme";
import { splitPlans } from "@/plans/participation";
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

  const { mine, others } = splitPlans(plans ?? [], userId);

  return (
    <Screen title="Explore Plans">
      {error ? (
        <View style={styles.message}>
          <Text style={textStyles.body}>{error}</Text>
          <Button title="Try again" variant="secondary" onPress={loadPlans} />
        </View>
      ) : plans === null ? (
        <Loading />
      ) : plans.length === 0 ? (
        <View style={styles.message}>
          <Text style={textStyles.heading}>Upcoming plans</Text>
          <Text style={textStyles.body}>No upcoming plans yet.</Text>
          <Button title="Create a plan" onPress={() => router.push("/plans/new")} />
        </View>
      ) : (
        <>
          {mine.length > 0 ? (
            <View style={styles.section}>
              <Text style={textStyles.heading}>Your plans</Text>
              {mine.map((plan) => (
                <PlanCard key={plan.id} plan={plan} userId={userId} />
              ))}
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={textStyles.heading}>Upcoming plans</Text>
            {others.length > 0 ? (
              others.map((plan) => <PlanCard key={plan.id} plan={plan} userId={userId} />)
            ) : (
              <Text style={textStyles.body}>No other plans right now.</Text>
            )}
          </View>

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

const styles = StyleSheet.create({
  message: {
    gap: 4,
    marginTop: 8,
  },
  section: {
    gap: 12,
    marginTop: 8,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
  },
  action: {
    flex: 1,
  },
});

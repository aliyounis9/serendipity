import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ApiError, fetchPlans } from "@/api/client";
import { useAuth } from "@/auth/auth-context";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { Loading } from "@/components/loading";
import { Screen } from "@/components/screen";
import { colors, textStyles } from "@/constants/theme";
import { planCardDate } from "@/plans/form";
import { goingLabel, joinStatus, spotsLabel, splitPlans } from "@/plans/participation";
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

const MAX_FACES = 4;

function PlanCard({ plan, userId }: { plan: Plan; userId: string | undefined }) {
  const date = planCardDate(plan.starts_at);
  const status = joinStatus(plan, userId);
  const extra = plan.participants.length - MAX_FACES;
  const isFull = plan.participants.length >= plan.max_participants;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: "/plans/[id]", params: { id: plan.id } })}
      style={styles.card}
    >
      <View style={styles.top}>
        <View style={styles.badge}>
          <Text style={styles.badgeWeekday}>{date.weekday}</Text>
          <Text style={styles.badgeDay}>{date.day}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>
            {plan.title}
          </Text>
          <Text style={textStyles.hint} numberOfLines={1}>
            {plan.location}
          </Text>
          <Text style={textStyles.hint}>{date.time}</Text>
        </View>
      </View>

      <View style={styles.bottom}>
        <View style={styles.faces} accessibilityLabel={goingLabel(plan)}>
          {plan.participants.slice(0, MAX_FACES).map((person, index) => (
            <Avatar
              key={person.id}
              name={person.display_name}
              style={index > 0 && styles.faceOverlap}
            />
          ))}
          {extra > 0 ? <Text style={styles.more}>+{extra}</Text> : null}
        </View>
        <Text style={[styles.spots, isFull && styles.spotsFull]}>{spotsLabel(plan)}</Text>
        {status === "organizing" || status === "going" ? (
          <Text style={styles.pill}>{status === "organizing" ? "You're organizing" : "You're going"}</Text>
        ) : null}
      </View>
    </Pressable>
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
  card: {
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  top: {
    flexDirection: "row",
    gap: 14,
  },
  badge: {
    width: 56,
    height: 60,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSelected,
  },
  badgeWeekday: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    color: colors.accent,
  },
  badgeDay: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
  },
  bottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  faces: {
    flexDirection: "row",
    alignItems: "center",
  },
  faceOverlap: {
    marginLeft: -8,
  },
  more: {
    marginLeft: 4,
    fontSize: 13,
    color: colors.textMuted,
  },
  spots: {
    flex: 1,
    fontSize: 14,
    color: colors.textMuted,
  },
  spotsFull: {
    color: colors.textSubtle,
  },
  pill: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    overflow: "hidden",
    fontSize: 12,
    fontWeight: "600",
    color: colors.accent,
    backgroundColor: colors.surfaceSelected,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
  },
  action: {
    flex: 1,
  },
});

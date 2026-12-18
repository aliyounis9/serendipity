import type { Href } from "expo-router";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { API_URL, ApiError, fetchPlans } from "@/api/client";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { Loading } from "@/components/loading";
import { PlanCard } from "@/components/plan-card";
import { Screen } from "@/components/screen";
import { colors, textStyles } from "@/constants/theme";
import { splitPlans } from "@/plans/participation";
import type { Plan } from "@/types/plan";

// Plans need the backend, so they only appear in builds where
// EXPO_PUBLIC_API_URL is set.
const PLANS_ENABLED = API_URL !== undefined;

export default function HomeScreen() {
  const { isAvailable, isLoading, session } = useAuth();

  return (
    <Screen title="Home">
      <Text style={textStyles.title}>Serendipity</Text>
      <Text style={textStyles.body}>
        Discover spontaneous things to do nearby and meet new people in small
        groups.
      </Text>
      <Text style={textStyles.body}>
        Got a free afternoon or a couple of hours? Serendipity suggests
        something to do and brings a few people together to do it.
      </Text>

      {PLANS_ENABLED && session ? <YourUpcomingPlans userId={session.user.id} /> : null}

      <View style={styles.cards}>
        <HomeCard
          title="Recommended for You"
          description="Find an activity and people to enjoy it with."
          href="/welcome"
          primary
        />
        {PLANS_ENABLED ? (
          <>
            <HomeCard
              title="Explore Plans"
              description="See what others are planning."
              href="/plans"
            />
            <HomeCard
              title="Create a Plan"
              description="Bring people together."
              href="/plans/new"
            />
          </>
        ) : null}
      </View>

      {PLANS_ENABLED && isAvailable && !isLoading ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push(session ? "/account" : "/sign-in")}
          style={styles.account}
        >
          <Text style={textStyles.hint}>
            {session ? `Signed in as ${session.user.email}` : "Sign in or create an account"}
          </Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const UPCOMING_PLANS_SHOWN = 2;

function YourUpcomingPlans({ userId }: { userId: string }) {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setPlans(splitPlans(await fetchPlans(), userId).mine);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Something went wrong.");
    }
  }, [userId]);

  // Reload when coming back to Home, e.g. after joining or cancelling a plan.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <View style={styles.nextPlans}>
      <Text style={styles.sectionLabel}>Your upcoming plans</Text>
      {error ? (
        <>
          <Text style={textStyles.hint}>{error}</Text>
          <Button title="Try again" variant="secondary" onPress={load} />
        </>
      ) : plans === null ? (
        <Loading />
      ) : plans.length === 0 ? (
        <Text style={textStyles.hint}>You haven&apos;t joined any plans yet.</Text>
      ) : (
        <>
          {plans.slice(0, UPCOMING_PLANS_SHOWN).map((plan) => (
            <PlanCard key={plan.id} plan={plan} userId={userId} />
          ))}
          <Pressable accessibilityRole="link" onPress={() => router.push("/plans")}>
            <Text style={styles.seeAll}>
              {plans.length > UPCOMING_PLANS_SHOWN ? `See all ${plans.length} of your plans` : "See all plans"}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

type HomeCardProps = {
  title: string;
  description: string;
  href: Href;
  primary?: boolean;
};

function HomeCard({ title, description, href, primary = false }: HomeCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(href)}
      style={[styles.card, primary && styles.cardPrimary]}
    >
      <Text style={[styles.cardTitle, primary && styles.cardTitlePrimary]}>{title}</Text>
      <Text style={textStyles.body}>{description}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  nextPlans: {
    gap: 12,
    marginTop: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    color: colors.textSubtle,
  },
  seeAll: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.accent,
  },
  cards: {
    gap: 12,
    marginTop: 12,
  },
  card: {
    gap: 4,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardPrimary: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceSelected,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
  },
  cardTitlePrimary: {
    color: colors.accent,
  },
  account: {
    alignSelf: "center",
    marginTop: 16,
    padding: 8,
  },
});

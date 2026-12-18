import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ApiError, cancelPlan, fetchPlan, joinPlan, leavePlan } from "@/api/client";
import { useAuth } from "@/auth/auth-context";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { Loading } from "@/components/loading";
import { Screen } from "@/components/screen";
import { colors, textStyles } from "@/constants/theme";
import { formatDateTime } from "@/plans/form";
import { goingLabel, joinStatus, type JoinStatus } from "@/plans/participation";
import { languageNames } from "@/profiles/languages";
import type { Plan } from "@/types/plan";

type ActionError = { message: string; needsProfile: boolean };

export default function PlanDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isAvailable, isLoading: isAuthLoading, session } = useAuth();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [isUpdating, setIsUpdating] = useState(false);
  const [actionError, setActionError] = useState<ActionError | null>(null);

  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) {
      return;
    }
    // Ignore a response that arrives after the user has left the screen.
    let isCurrent = true;
    fetchPlan(id)
      .then((loaded) => isCurrent && setPlan(loaded))
      .catch((caught) => {
        if (isCurrent) {
          setError(caught instanceof ApiError ? caught.message : "Something went wrong.");
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [id, attempt, userId]);

  async function changeParticipation(action: typeof joinPlan) {
    setActionError(null);
    setIsUpdating(true);
    try {
      setPlan(await action(id));
    } catch (caught) {
      if (!(caught instanceof ApiError)) {
        setActionError({ message: "Something went wrong.", needsProfile: false });
        return;
      }
      setActionError({ message: caught.message, needsProfile: caught.kind === "forbidden" });
      if (caught.kind === "conflict") {
        // The plan changed since it was loaded (e.g. it filled up), so show it as it is now.
        setAttempt((n) => n + 1);
      }
    } finally {
      setIsUpdating(false);
    }
  }

  if (!isAvailable) {
    return (
      <Screen title="Plan">
        <Text style={textStyles.body}>
          Seeing plans needs an account, and sign-in isn&apos;t available in this version of the
          app.
        </Text>
      </Screen>
    );
  }

  if (!session) {
    return (
      <Screen title="Plan">
        {isAuthLoading ? null : (
          <>
            <Text style={textStyles.heading}>Sign in to see this plan</Text>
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

  if (error) {
    return (
      <Screen title="Plan">
        <Text style={textStyles.body}>{error}</Text>
        <Button
          title="Try again"
          variant="secondary"
          onPress={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
        <Button title="All plans" onPress={() => router.dismissTo("/plans")} />
      </Screen>
    );
  }

  if (!plan) {
    return (
      <Screen title="Plan">
        <Loading />
      </Screen>
    );
  }

  const status = joinStatus(plan, session?.user.id);

  return (
    <Screen title="Plan">
      <View style={styles.card}>
        <Text style={textStyles.heading}>{plan.title}</Text>
        {plan.description ? <Text style={textStyles.body}>{plan.description}</Text> : null}
        <Detail label="When" value={formatDateTime(plan.starts_at)} />
        <Detail label="Where" value={plan.location} />
        <View style={styles.detail}>
          <Text style={styles.detailLabel}>Going · {goingLabel(plan)}</Text>
          {plan.participants.map((person) => (
            <View key={person.id} style={styles.person}>
              <Avatar name={person.display_name} size={36} />
              <View style={styles.personText}>
                <Text style={styles.personName}>
                  {person.display_name}
                  {person.id === plan.organizer.id ? (
                    <Text style={styles.organizer}> · organizer</Text>
                  ) : null}
                </Text>
                {person.languages.length > 0 ? (
                  <Text style={textStyles.hint}>Speaks {languageNames(person.languages)}</Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      </View>

      {isAvailable && !isAuthLoading ? (
        <Participation
          status={status}
          isUpdating={isUpdating}
          error={actionError}
          onJoin={() => changeParticipation(joinPlan)}
          onLeave={() => changeParticipation(leavePlan)}
        />
      ) : null}

      {status === "organizing" && new Date(plan.starts_at) > new Date() ? (
        <CancelPlan planId={plan.id} />
      ) : null}
    </Screen>
  );
}

type ParticipationProps = {
  status: JoinStatus;
  isUpdating: boolean;
  error: ActionError | null;
  onJoin: () => void;
  onLeave: () => void;
};

function Participation({ status, isUpdating, error, onJoin, onLeave }: ParticipationProps) {
  switch (status) {
    case "organizing":
      return <Text style={textStyles.hint}>You&apos;re organizing this plan.</Text>;
    case "going_started":
      return <Text style={textStyles.hint}>You&apos;re in this plan.</Text>;
    case "started":
      return <Text style={textStyles.hint}>This plan has already started.</Text>;
    case "full":
      return <Text style={textStyles.hint}>This plan is full.</Text>;
    case "sign_in":
      return <Button title="Sign in to join" onPress={() => router.push("/sign-in")} />;
    case "going":
      return (
        <>
          <Text style={textStyles.body}>You&apos;re going.</Text>
          <ErrorMessage error={error} />
          <Button
            title={isUpdating ? "Leaving…" : "Leave plan"}
            variant="secondary"
            disabled={isUpdating}
            onPress={onLeave}
          />
        </>
      );
    case "can_join":
      return (
        <>
          <ErrorMessage error={error} />
          <Button
            title={isUpdating ? "Joining…" : "Join plan"}
            disabled={isUpdating}
            onPress={onJoin}
          />
        </>
      );
  }
}

// Asks first: cancelling removes the plan for everyone who joined.
function CancelPlan({ planId }: { planId: string }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setError(null);
    setIsCancelling(true);
    try {
      await cancelPlan(planId);
      router.dismissTo("/plans");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Something went wrong.");
      setIsCancelling(false);
    }
  }

  if (!isConfirming) {
    return <Button title="Cancel plan" variant="secondary" onPress={() => setIsConfirming(true)} />;
  }

  return (
    <View style={styles.confirm}>
      <Text style={textStyles.body}>
        Cancel this plan? It will be removed for everyone who joined.
      </Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        title={isCancelling ? "Cancelling…" : "Yes, cancel it"}
        disabled={isCancelling}
        onPress={confirm}
      />
      <Button
        title="Keep plan"
        variant="secondary"
        disabled={isCancelling}
        onPress={() => {
          setError(null);
          setIsConfirming(false);
        }}
      />
    </View>
  );
}

// Only shown next to a button. When there's no button, the status line
// already says why (e.g. "This plan is full").
function ErrorMessage({ error }: { error: ActionError | null }) {
  if (!error) {
    return null;
  }
  return (
    <>
      <Text style={styles.error}>{error.message}</Text>
      {error.needsProfile ? (
        <Button
          title="Set up profile"
          variant="secondary"
          onPress={() => router.push("/profile")}
        />
      ) : null}
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  detail: {
    gap: 2,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    color: colors.textSubtle,
  },
  detailValue: {
    fontSize: 16,
    color: colors.text,
  },
  person: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 10,
  },
  personText: {
    flex: 1,
  },
  personName: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  organizer: {
    fontWeight: "400",
    color: colors.textSubtle,
  },
  error: {
    fontSize: 14,
    color: colors.notice,
  },
  confirm: {
    gap: 4,
    marginTop: 8,
  },
});

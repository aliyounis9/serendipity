import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { colors, textStyles } from "@/constants/theme";
import { planCardDate } from "@/plans/form";
import { goingLabel, joinStatus, spotsLabel } from "@/plans/participation";
import type { Plan } from "@/types/plan";

const MAX_FACES = 4;

export function PlanCard({ plan, userId }: { plan: Plan; userId: string | undefined }) {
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
});

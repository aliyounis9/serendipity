import { Pressable, StyleSheet, Text } from "react-native";

import { colors } from "@/constants/theme";

type ChipProps = {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
};

// A small toggle for picking several short options, e.g. languages.
export function Chip({ label, selected, disabled = false, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected, disabled && styles.chipDisabled]}
    >
      <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceSelected,
  },
  chipDisabled: {
    opacity: 0.35,
  },
  label: {
    fontSize: 15,
    color: colors.textMuted,
  },
  labelSelected: {
    color: colors.text,
    fontWeight: "600",
  },
});

import { StyleSheet, TextInput } from "react-native";

import { colors } from "@/constants/theme";

export type DateTimeInputProps = {
  mode: "date" | "time";
  value: string; // "YYYY-MM-DD" for dates, "HH:MM" (24-hour) for times
  onChange: (value: string) => void;
  // Earliest and latest selectable value, in the same format as value.
  min?: string;
  max?: string;
  // For times: offer every N minutes (e.g. 15 → 9:00, 9:15, 9:30).
  stepMinutes?: number;
};

// The native app (e.g. in Expo Go): plain text fields for now. The website,
// including on phones, uses date-time-input.web.tsx with the browser's pickers.
export function DateTimeInput({ mode, value, onChange }: DateTimeInputProps) {
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={mode === "date" ? "2026-11-21" : "15:00 (24h)"}
      placeholderTextColor={colors.textSubtle}
      autoCapitalize="none"
      style={styles.input}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
});

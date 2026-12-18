import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { colors, textStyles } from "@/constants/theme";

const SLOW_AFTER_MS = 5_000;

// A spinner that explains a long wait. The deployed server sleeps when nobody
// has used it for a while, and waking it takes up to a minute.
export function Loading() {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator color={colors.accent} />
      {isSlow ? (
        <Text style={[textStyles.hint, styles.text]}>
          Waking up the server. The first visit can take up to a minute.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 24,
    gap: 12,
    alignItems: "center",
  },
  text: {
    textAlign: "center",
  },
});

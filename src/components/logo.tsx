import { StyleSheet, View } from "react-native";

import { colors } from "@/constants/theme";

// The three dots from the app icon, drawn at any size.
const DOTS = [
  { x: 392, y: 400, r: 96 },
  { x: 648, y: 452, r: 76 },
  { x: 468, y: 660, r: 84 },
];
const ICON_SIZE = 1024;

export function Logo({ size = 24 }: { size?: number }) {
  // The dots fill the middle of the icon, so scale from that part only.
  const scale = size / (ICON_SIZE * 0.45);
  const offset = ICON_SIZE * 0.275;
  return (
    <View style={{ width: size, height: size }}>
      {DOTS.map(({ x, y, r }) => (
        <View
          key={x}
          style={[
            styles.dot,
            {
              left: (x - r - offset) * scale,
              top: (y - r - offset) * scale,
              width: r * 2 * scale,
              height: r * 2 * scale,
              borderRadius: r * scale,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    position: "absolute",
    backgroundColor: colors.accent,
  },
});

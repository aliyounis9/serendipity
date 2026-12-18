import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { colors } from "@/constants/theme";
import { initial } from "@/plans/participation";

type AvatarProps = {
  name: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

export function Avatar({ name, size = 28, style }: AvatarProps) {
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }, style]}>
      <Text style={[styles.text, { fontSize: size * 0.43 }]}>{initial(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.border,
  },
  text: {
    fontWeight: "700",
    color: colors.text,
  },
});

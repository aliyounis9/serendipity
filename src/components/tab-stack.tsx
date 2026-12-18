import { Stack } from "expo-router";
import { useWindowDimensions } from "react-native";

import { stackOptions, WIDE_SCREEN } from "@/constants/navigation";

// The stack inside each tab. On wide screens the top bar already names the
// tab, so its first page doesn't repeat it in a header.
export function TabStack() {
  const isWide = useWindowDimensions().width >= WIDE_SCREEN;
  return (
    <Stack
      screenOptions={({ route }) => ({
        ...stackOptions,
        headerShown: !(isWide && route.name === "index"),
      })}
    />
  );
}

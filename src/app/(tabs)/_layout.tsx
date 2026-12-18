import { BottomTabBar, Tabs } from "expo-router/tabs";
import { useWindowDimensions } from "react-native";

import { TopBar } from "@/components/top-bar";
import { WIDE_SCREEN } from "@/constants/navigation";
import { colors } from "@/constants/theme";

export default function TabsLayout() {
  const isWide = useWindowDimensions().width >= WIDE_SCREEN;

  return (
    <Tabs
      tabBar={(props) => (isWide ? <TopBar {...props} /> : <BottomTabBar {...props} />)}
      screenOptions={{
        // Each tab has its own stack with headers.
        headerShown: false,
        tabBarPosition: isWide ? "top" : "bottom",
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarIconStyle: { display: "none" },
        tabBarLabelStyle: { fontSize: 15, fontWeight: "600" },
        tabBarItemStyle: { justifyContent: "center" },
      }}
    >
      <Tabs.Screen name="(home)" options={{ title: "Home" }} />
      <Tabs.Screen name="plans" options={{ title: "Plans" }} />
      <Tabs.Screen name="account" options={{ title: "Profile" }} />
    </Tabs>
  );
}

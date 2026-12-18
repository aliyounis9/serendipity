import type { BottomTabBarProps } from "expo-router/tabs";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Logo } from "@/components/logo";
import { colors } from "@/constants/theme";

// The tab bar on wide screens: name on the left, tabs on the right.
export function TopBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  return (
    <View style={styles.bar}>
      <View style={styles.inner}>
        <Pressable
          accessibilityRole="link"
          onPress={() => navigateToTab(state.routes[0].key)}
          style={styles.brand}
        >
          <Logo />
          <Text style={styles.name}>Serendipity</Text>
        </Pressable>

        <View style={styles.tabs} accessibilityRole="tablist">
          {state.routes.map((route, index) => {
            const isActive = state.index === index;
            const title = descriptors[route.key].options.title ?? route.name;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                // Same as the built-in tab bar: pressing the open tab lets its
                // stack go back to the first page.
                onPress={() => {
                  const event = emitter.emit({
                    type: "tabPress",
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!isActive && !event.defaultPrevented) {
                    navigateToTab(route.key);
                  }
                }}
                style={[styles.tab, isActive && styles.tabActive]}
              >
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>{title}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  inner: {
    width: "100%",
    maxWidth: 960,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
  },
  name: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  tabs: {
    flexDirection: "row",
    gap: 8,
  },
  tab: {
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabActive: {
    borderBottomColor: colors.accent,
  },
  tabText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.textSubtle,
  },
  tabTextActive: {
    color: colors.accent,
  },
});

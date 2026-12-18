import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { wakeServer } from "@/api/client";
import { AuthProvider } from "@/auth/auth-context";
import { colors } from "@/constants/theme";
import { PreferencesProvider } from "@/preferences/preferences-context";

export default function RootLayout() {
  useEffect(() => {
    wakeServer();
  }, []);

  return (
    <AuthProvider>
      <PreferencesProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        />
      </PreferencesProvider>
    </AuthProvider>
  );
}

import { Stack } from "expo-router";
import Head from "expo-router/head";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform } from "react-native";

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
        {Platform.OS === "web" ? (
          <Head>
            <title>Serendipity</title>
            <meta
              name="description"
              content="Spontaneous things to do in San Francisco, with a few new people."
            />
            <meta name="theme-color" content={colors.background} />
            <link rel="manifest" href="/manifest.json" />
            <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
          </Head>
        ) : null}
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

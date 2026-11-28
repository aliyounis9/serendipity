import { createClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

import { authStorage } from "@/auth/auth-storage";

// Set in .env.local (see .env.example). Without them, sign-in is turned off.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

export const supabase = url && key
  ? createClient(url, key, {
      auth: {
        storage: authStorage,
        persistSession: true,
        autoRefreshToken: true,
        // We don't sign in through links that redirect back to the app.
        detectSessionInUrl: false,
      },
    })
  : null;

// On phones, timers stop while the app is in the background, so only keep
// refreshing the token while the app is open.
if (supabase && Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

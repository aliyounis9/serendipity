import { colors } from "@/constants/theme";

// Shared by the app's stacks: the root one and the one inside each tab.
export const stackOptions = {
  // A shade lighter than the page, so the header reads as its own bar.
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.text,
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.background },
  // Each screen sets its title. Without this, a page shows its file name
  // (e.g. "[id]") until the app has loaded.
  title: "",
};

// From this width (tablets and computers), the tabs become a top bar like a
// website's menu. Below it, they stay at the bottom where a thumb reaches.
export const WIDE_SCREEN = 768;

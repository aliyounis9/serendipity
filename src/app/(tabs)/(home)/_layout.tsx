import { TabStack } from "@/components/tab-stack";

// Opening a link straight to a deeper screen still puts the tab's first
// screen underneath, so there's something to go back to.
export const unstable_settings = { initialRouteName: "index" };

export default TabStack;

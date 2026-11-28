// SecureStore doesn't exist in browsers. Leaving storage unset makes Supabase
// use the browser's localStorage (or memory while pages are pre-rendered).
export const authStorage = undefined;

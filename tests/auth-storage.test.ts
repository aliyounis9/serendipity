import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

import { authStorage } from "@/auth/auth-storage";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// In-memory stand-in for the Keychain / Keystore.
jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: async (key: string) => store.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

jest.mock("expo-crypto", () => ({
  getRandomBytes: (count: number) => crypto.getRandomValues(new Uint8Array(count)),
}));

const NAME = "sb-test-auth-token";
const session = JSON.stringify({ access_token: "access-abc", refresh_token: "refresh-secret-123" });

beforeEach(async () => {
  await authStorage.removeItem(NAME);
});

test("returns the session it saved", async () => {
  await authStorage.setItem(NAME, session);

  expect(await authStorage.getItem(NAME)).toBe(session);
});

test("doesn't store the session in plain text", async () => {
  await authStorage.setItem(NAME, session);

  const stored = await AsyncStorage.getItem(NAME);
  expect(stored).not.toBeNull();
  expect(stored).not.toContain("refresh-secret-123");
});

test("can't read the session without the key from SecureStore", async () => {
  await authStorage.setItem(NAME, session);
  await SecureStore.deleteItemAsync(NAME);

  expect(await authStorage.getItem(NAME)).toBeNull();
});

test("uses a new key for every save", async () => {
  await authStorage.setItem(NAME, session);
  const first = await AsyncStorage.getItem(NAME);
  await authStorage.setItem(NAME, session);
  const second = await AsyncStorage.getItem(NAME);

  expect(second).not.toBe(first);
  expect(await authStorage.getItem(NAME)).toBe(session);
});

test("removing deletes both the session and the key", async () => {
  await authStorage.setItem(NAME, session);
  await authStorage.removeItem(NAME);

  expect(await AsyncStorage.getItem(NAME)).toBeNull();
  expect(await SecureStore.getItemAsync(NAME)).toBeNull();
  expect(await authStorage.getItem(NAME)).toBeNull();
});

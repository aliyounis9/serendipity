import AsyncStorage from "@react-native-async-storage/async-storage";
import * as aesjs from "aes-js";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";

// Session storage on iOS and Android. SecureStore only holds about 2 KB, so the
// session is encrypted into AsyncStorage and only the key goes in SecureStore.
export const authStorage = {
  async getItem(name: string): Promise<string | null> {
    const encrypted = await AsyncStorage.getItem(name);
    const keyHex = await SecureStore.getItemAsync(name);
    if (!encrypted || !keyHex) {
      return null;
    }
    return decrypt(encrypted, aesjs.utils.hex.toBytes(keyHex));
  },

  async setItem(name: string, value: string): Promise<void> {
    // A new key for every write, so a key is never used twice.
    const key = Crypto.getRandomBytes(32);
    await SecureStore.setItemAsync(name, aesjs.utils.hex.fromBytes(key));
    await AsyncStorage.setItem(name, encrypt(value, key));
  },

  async removeItem(name: string): Promise<void> {
    await AsyncStorage.removeItem(name);
    await SecureStore.deleteItemAsync(name);
  },
};

function encrypt(value: string, key: Uint8Array): string {
  const aes = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(1));
  return aesjs.utils.hex.fromBytes(aes.encrypt(aesjs.utils.utf8.toBytes(value)));
}

function decrypt(encrypted: string, key: Uint8Array): string {
  const aes = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(1));
  return aesjs.utils.utf8.fromBytes(aes.decrypt(aesjs.utils.hex.toBytes(encrypted)));
}

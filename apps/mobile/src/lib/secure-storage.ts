import * as SecureStore from "expo-secure-store";
import { createSecureTokenStore } from "./token-store";

/** Prefer device-local storage that is only available after unlock. */
const WRITE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export const secureTokenStore = createSecureTokenStore(
  {
    getItemAsync: (key) => SecureStore.getItemAsync(key),
    setItemAsync: (key, value, options) =>
      SecureStore.setItemAsync(key, value, options as SecureStore.SecureStoreOptions | undefined),
    deleteItemAsync: (key) => SecureStore.deleteItemAsync(key),
  },
  WRITE_OPTIONS
);

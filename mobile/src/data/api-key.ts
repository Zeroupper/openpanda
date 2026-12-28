import * as SecureStore from "expo-secure-store";

/** The learner's own OpenRouter key. Never built into the app or an update:
 * anyone could read it out of there. */
const name = "openrouter_api_key";

export function loadApiKey(): string {
  try {
    return SecureStore.getItem(name) ?? "";
  } catch {
    return ""; // An unreadable keystore must not stop the app from starting.
  }
}

/** A key saved or deleted by hand also ends a login still open in the browser. */
export function saveApiKey(key: string) {
  saveLoginSecret("");
  SecureStore.setItem(name, key);
}
export function deleteApiKey() {
  saveLoginSecret("");
  return SecureStore.deleteItemAsync(name);
}

/** Proves that a login that comes back was started here. Empty when none is
 * open. */
const loginName = "openrouter_login";
export const saveLoginSecret = (secret: string) => SecureStore.setItem(loginName, secret);
export const loginSecret = () => SecureStore.getItem(loginName) ?? "";

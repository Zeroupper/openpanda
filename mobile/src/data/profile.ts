import * as SecureStore from "expo-secure-store";
import { Storage } from "expo-sqlite/kv-store";

/** Who the learner is to friends. There is no login: the phone keeps this. */
export type Profile = {
  /** Eight words that open the profile on another phone. */
  code: string;
  /** Whether the learner says to have it somewhere else too. */
  codeSaved?: boolean;
  /** Of this phone, until another one opens the profile. */
  token: string;
  /** When the progress was last copied to the server. */
  uploadedAt?: number;
};

const name = "friends_profile";

/** The iPhone keeps the profile when the app is removed, but not the progress. It
 * must then be brought back with the code: a new start would replace the copy. */
export const profileIsHere = () => Storage.getItemSync(name) !== null;

export function loadProfile(): Profile | undefined {
  try {
    return JSON.parse(SecureStore.getItem(name) ?? "") as Profile;
  } catch {
    return undefined; // None yet, or an unreadable keystore.
  }
}

export function saveProfile(profile: Profile) {
  SecureStore.setItem(name, JSON.stringify(profile));
  Storage.setItemSync(name, "here");
}
export const deleteProfile = () => SecureStore.deleteItemAsync(name);

import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { stayLive, useFriends } from "../state/friends";

/** Shows at once what friends do, for as long as the app is open. Once in the app. */
export function useLive() {
  const token = useFriends((s) => s.profile?.token);
  const [isOpen, setIsOpen] = useState(true);
  useEffect(() => {
    const changed = AppState.addEventListener("change", (state) => setIsOpen(state !== "background"));
    return () => changed.remove();
  }, []);
  useEffect(() => (token && isOpen ? stayLive(token) : undefined), [token, isOpen]);
}

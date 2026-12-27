import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { clearNotifications } from "../device/push";
import { useApp } from "../state/app";
import { registerPhone, stayLive, useFriends } from "../state/friends";

/** Shows at once what friends do, for as long as the app is open, and lets the
 * server tell the phone after that. Once in the app. */
export function useLive() {
  const token = useFriends((s) => s.profile?.token);
  // Another course has another language.
  const opened = useApp((s) => s.opened);
  const [isOpen, setIsOpen] = useState(true);
  useEffect(() => {
    const changed = AppState.addEventListener("change", (state) => setIsOpen(state !== "background"));
    return () => changed.remove();
  }, []);
  useEffect(() => (token && isOpen ? stayLive(token) : undefined), [token, isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    clearNotifications().catch(() => {});
    if (token) registerPhone(token);
  }, [token, isOpen, opened]);
}

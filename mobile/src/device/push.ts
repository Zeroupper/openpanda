import * as Notifications from "expo-notifications";
import type { Phone } from "../data/friends-server";
import { tr } from "../languages/tr";

/** The server sends to this one. */
const channel = "friends";

/** Only once: Android puts the app in the background to ask, even when it already
 * may, and coming back from there gets here again. */
let asked: Promise<unknown> | undefined;

/** Where the server reaches this phone when the app is closed, and what it says
 * there. Nowhere without permission. */
export async function pushPhone(): Promise<Phone> {
  await (asked ??= Notifications.requestPermissionsAsync());
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return { token: "", words: {} };
  await Notifications.setNotificationChannelAsync(channel, {
    name: tr("Friends"),
    importance: Notifications.AndroidImportance.HIGH,
  });
  const { data: token } = await Notifications.getExpoPushTokenAsync();
  // The server puts in who it is.
  const who = "{0}";
  return {
    token,
    words: {
      challenge: [
        tr("{0} challenges you", who),
        // Whatever kind of challenge it is.
        tr("Every right answer helps your panda win"),
      ],
      ready: [tr("{0} is ready!", who), tr("Your challenge was accepted.")],
      asking: [who, tr("Wants to be friends")],
    },
  };
}

/** The open app shows the same by itself. */
export const clearNotifications = () => Notifications.dismissAllNotificationsAsync();

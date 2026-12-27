import * as Notifications from "expo-notifications";
import type { Phone } from "../data/friends-server";
import { tr } from "../languages/tr";

/** The server sends to this one. */
const channel = "friends";

/** Where the server reaches this phone when the app is closed, and what it says
 * there. Nowhere without permission. */
export async function pushPhone(): Promise<Phone> {
  const { granted } = await Notifications.requestPermissionsAsync();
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
        tr("A race: every right answer makes your panda faster"),
      ],
      ready: [tr("{0} is ready!", who), tr("Your challenge was accepted.")],
      asking: [who, tr("Wants to be friends")],
    },
  };
}

/** The open app shows the same by itself. */
export const clearNotifications = () => Notifications.dismissAllNotificationsAsync();

import * as Haptics from "expo-haptics";
import { router, usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { readLook } from "../core/look";
import type { FriendsServer, View as Everything } from "../data/friends-server";
import { tr } from "../languages/tr";
import { friendOf, nameOf, useFriends, withServer } from "../state/friends";
import { Button } from "../ui/button";
import { Fill, Row } from "../ui/card";
import { ErrorBox } from "../ui/feedback";
import { IconBadge, IconButton, type IconName } from "../ui/icon";
import type { Hue } from "../ui/palettes";
import { Text } from "../ui/text";
import { useTheme } from "../ui/theme";
import { PandaPicture } from "./panda-picture";
import { useRequest } from "./use-request";

type News = {
  key: string;
  icon: IconName;
  hue: Hue;
  /** Of the friend's panda, instead of the icon. */
  look?: string;
  title: string;
  about: string;
  yes: string;
  no: string;
  /** Opens the challenge, or tells the server. */
  accept: number | ((server: FriendsServer) => Promise<Everything>);
  reject?: (server: FriendsServer) => Promise<Everything>;
};

function newsIn(view: Everything): News[] {
  const [accept, reject] = [tr("Accept"), tr("Reject")];
  const asking = view.asking.map(
    ({ id, tag }): News => ({
      key: `person ${id}`,
      icon: "person-add",
      hue: "blue",
      title: tag,
      about: tr("Wants to be friends"),
      yes: accept,
      no: reject,
      accept: (server) => server.befriend(tag),
      reject: (server) => server.part(id),
    }),
  );
  const challenges = view.challenges
    .filter((c) => c.myDone === 0 && !c.myStart && c.mine === c.accepted)
    .map((c): News => {
      const { look } = friendOf(view, c) ?? {};
      const shared = { icon: "sports-esports", hue: "orange", look, accept: c.id } as const;
      const name = nameOf(view, c);
      return c.mine
        ? {
            ...shared,
            key: `ready ${c.id}`,
            title: tr("{0} is ready!", name),
            about: tr("Your challenge was accepted."),
            yes: tr("Let’s play"),
            no: tr("Later"),
          }
        : {
            ...shared,
            key: `challenge ${c.id}`,
            title: tr("{0} challenges you", name),
            about: tr("A race: every right answer makes your panda faster"),
            yes: accept,
            no: reject,
            reject: (server) => server.dropChallenge(c.id),
          };
    });
  return [...challenges, ...asking];
}

/** Where nothing may come in between. */
const busyScreens = ["/challenge", "/streak", "/sit-exam", "/level-check"];

/** What a friend wants, on top of any screen as soon as it happens. Once in the app. */
export function LiveCard() {
  const view = useFriends((s) => s.view);
  const isBusy = busyScreens.includes(usePathname());
  const [closed, setClosed] = useState<string[]>([]);
  const news = view && !isBusy && newsIn(view).find((n) => !closed.includes(n.key));
  if (!news) return null;
  return <Shown key={news.key} news={news} onClose={() => setClosed([...closed, news.key])} />;
}

function Shown({ news, onClose }: { news: News; onClose: () => void }) {
  const { icon, hue, look, title, about, yes, no, accept, reject } = news;
  const { card, line } = useTheme();
  const insets = useSafeAreaInsets();
  const request = useRequest();
  const [place] = useState(() => new Animated.Value(-300));
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const slide = Animated.spring(place, { toValue: 0, bounciness: 6, useNativeDriver: true });
    slide.start();
    return () => slide.stop();
  }, [place]);

  // The server's answer takes the card away.
  const tell = (action: Parameters<typeof withServer>[0]) =>
    request.run(() => withServer(action), () => {});
  const onYes = () => {
    if (typeof accept !== "number") return tell(accept);
    onClose();
    router.push({ pathname: "/challenge", params: { id: accept } });
  };

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={{
        position: "absolute",
        top: insets.top + 8,
        left: 12,
        right: 12,
        padding: 16,
        gap: 14,
        borderRadius: 22,
        borderWidth: 2,
        borderColor: line,
        backgroundColor: card,
        boxShadow: [{ offsetX: 0, offsetY: 8, blurRadius: 24, color: "#00000040" }],
        transform: [{ translateY: place }],
      }}
    >
      <Row>
        {look === undefined ? (
          <IconBadge name={icon} hue={hue} />
        ) : (
          <PandaPicture look={readLook(look)} size={60} isFace />
        )}
        <Fill>
          <Text variant="title">{title}</Text>
          <Text variant="small">{about}</Text>
        </Fill>
        {/* It stays under Friends. */}
        <IconButton name="close" label={tr("Later")} onPress={onClose} />
      </Row>
      {request.error && <ErrorBox message={request.error} />}
      <Row>
        <View style={{ flex: 1 }}>
          <Button
            kind="outlined"
            label={no}
            disabled={request.busy}
            onPress={() => (reject ? tell(reject) : onClose())}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={yes} busy={request.busy} onPress={onYes} />
        </View>
      </Row>
    </Animated.View>
  );
}

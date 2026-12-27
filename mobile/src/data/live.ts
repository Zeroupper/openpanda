import { server, type View } from "./friends-server";

/** The server says something at least every 25 seconds. */
const longestSilenceMs = 60_000;

/** The one of React Native also takes headers. */
const Socket = WebSocket as unknown as new (
  url: string,
  protocols: undefined,
  options: { headers: Record<string, string> },
) => WebSocket;

/** Gets how everything is whenever it changes. Returns how to stop. */
export function openLive(token: string, onView: (view: View) => void, onLost: () => void) {
  const headers = { Authorization: `Bearer ${token}` };
  const socket = new Socket(`${server.replace("https", "wss")}/live`, undefined, { headers });
  let silence: ReturnType<typeof setTimeout>;
  const stop = () => {
    clearTimeout(silence);
    socket.onmessage = socket.onclose = null;
    socket.close();
  };
  const lost = () => {
    stop();
    onLost();
  };
  const listen = () => {
    clearTimeout(silence);
    silence = setTimeout(lost, longestSilenceMs);
  };
  socket.onmessage = ({ data }) => {
    listen();
    if (data) onView(JSON.parse(data));
    else socket.send(""); // Still here.
  };
  socket.onclose = lost;
  listen();
  return stop;
}

import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import { Linking } from "react-native";
import { randomBytes } from "../core/recovery-code";
import { ShownError } from "../core/shown-error";
import { loginSecret, saveLoginSecret } from "../data/api-key";
import { server } from "../data/friends-server";
import { tr } from "../languages/tr";
import { setApiKey } from "./app";

const method = "S256";

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

/** Opens OpenRouter, which comes back to /openrouter by way of our server, as it
 * only returns to web pages. */
export function startLogin() {
  const secret = bytesToHex(randomBytes());
  // Kept, as the app may be closed while the browser is open.
  saveLoginSecret(secret);
  const query = new URLSearchParams({
    callback_url: `${server}/openrouter`,
    code_challenge: base64url(sha256(utf8ToBytes(secret))),
    code_challenge_method: method,
  });
  return Linking.openURL(`https://openrouter.ai/auth?${query}`);
}

/** Trades what OpenRouter sent along for a key of the learner's own. */
export async function finishLogin(code: string) {
  const failed = new ShownError(tr("Signing in did not work. Try again."));
  const code_verifier = loginSecret();
  // Any web page can open the app with a code of its own.
  if (!code_verifier || !code) throw failed;
  const answer = await fetch("https://openrouter.ai/api/v1/auth/keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, code_verifier, code_challenge_method: method }),
  });
  const { key } = answer.ok ? await answer.json() : {};
  // Another key may have been saved meanwhile.
  if (!key || loginSecret() !== code_verifier) throw failed;
  setApiKey(key);
}

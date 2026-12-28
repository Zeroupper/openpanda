import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, concatBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { uuid } from "expo";

/** 88 random bits: too many to guess, few enough to write down. */
const codeWords = 8;
const nonceBytes = 24;

/** From the phone's own secure randomness, which is all of it that a live update
 * can use. */
export const randomBytes = () => sha256(utf8ToBytes(uuid.v4() + uuid.v4()));

export function newCode(): string {
  const bytes = randomBytes();
  return Array.from(
    { length: codeWords },
    (_, i) => wordlist[((bytes[2 * i] << 8) | bytes[2 * i + 1]) % wordlist.length],
  ).join(" ");
}

/** The code in what was typed, if it is one. */
export function readCode(text: string): string | undefined {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const isCode = words.length === codeWords && words.every((w) => wordlist.includes(w));
  return isCode ? words.join(" ") : undefined;
}

const secret = (code: string, use: "profile" | "progress") =>
  sha256(utf8ToBytes(`openpanda ${use} ${code}`));

/** Opens the profile on the server, and tells it nothing about the key of the
 * progress. */
export const profileKey = (code: string) => bytesToHex(secret(code, "profile"));

export function encrypt(file: Uint8Array, code: string): Uint8Array<ArrayBuffer> {
  const nonce = randomBytes().slice(0, nonceBytes);
  return concatBytes(nonce, xchacha20poly1305(secret(code, "progress"), nonce).encrypt(file));
}

/** Throws if it was not made with this code. */
export const decrypt = (file: Uint8Array, code: string): Uint8Array =>
  xchacha20poly1305(secret(code, "progress"), file.subarray(0, nonceBytes)).decrypt(
    file.subarray(nonceBytes),
  );

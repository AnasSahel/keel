import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM envelope encryption.
 *
 * The master key is read from `KEEL_MASTER_KEY` as a base64-encoded 32-byte
 * value. Every encrypt call draws a fresh random 12-byte IV, so rotating the
 * master key is the only thing a caller needs to think about. Output is all
 * base64 — safe to store in `text` columns.
 *
 * Decrypt throws on any failure (bad tag, truncated IV, wrong key). Callers
 * should treat that as a hard stop and surface a generic error — never leak
 * envelope state to the user.
 */

const ALGO = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;

export interface Envelope {
  ciphertext: string;
  iv: string;
  tag: string;
}

function loadMasterKey(): Buffer {
  const raw = process.env.KEEL_MASTER_KEY;
  if (!raw) {
    throw new Error("KEEL_MASTER_KEY env var is required (base64-encoded 32 bytes)");
  }
  let key: Buffer;
  try {
    key = Buffer.from(raw, "base64");
  } catch {
    throw new Error("KEEL_MASTER_KEY is not valid base64");
  }
  if (key.length !== KEY_BYTES) {
    throw new Error(
      `KEEL_MASTER_KEY must decode to exactly ${KEY_BYTES} bytes (got ${key.length})`,
    );
  }
  return key;
}

export function encrypt(plaintext: string): Envelope {
  const key = loadMasterKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: enc.toString("base64"),
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
  };
}

export function decrypt(envelope: Envelope): string {
  if (!envelope || typeof envelope !== "object") {
    throw new Error("decrypt: envelope is missing");
  }
  const { ciphertext, iv, tag } = envelope;
  if (!ciphertext || !iv || !tag) {
    throw new Error("decrypt: envelope is truncated (ciphertext/iv/tag required)");
  }
  const key = loadMasterKey();
  const ivBuf = Buffer.from(iv, "base64");
  const tagBuf = Buffer.from(tag, "base64");
  if (ivBuf.length !== IV_BYTES) {
    throw new Error(`decrypt: IV must be ${IV_BYTES} bytes (got ${ivBuf.length})`);
  }
  const decipher = createDecipheriv(ALGO, key, ivBuf);
  decipher.setAuthTag(tagBuf);
  try {
    const dec = Buffer.concat([
      decipher.update(Buffer.from(ciphertext, "base64")),
      decipher.final(),
    ]);
    return dec.toString("utf8");
  } catch (err) {
    throw new Error(
      `decrypt: authentication failed (${err instanceof Error ? err.message : "unknown"})`,
    );
  }
}

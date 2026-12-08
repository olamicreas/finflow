import * as Crypto from "expo-crypto";

/**
 * Generates a unique per-request verification code (APP-<NONCE>-<SIG>)
 * using native SHA-256 (CommonCrypto on iOS) so every offline SMS
 * matches the backend Python hashlib.sha256 signature 100% identically.
 */
export async function generateOfflineAppToken(
  secret: string,
  payload: string
): Promise<string> {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const timeSeed = Date.now().toString(36).toUpperCase().slice(-2);
  let randPart = "";
  for (let i = 0; i < 4; i++) {
    randPart += chars[Math.floor(Math.random() * chars.length)];
  }
  const nonce = `${timeSeed}${randPart}`.replace(/[^A-Z0-9]/g, "X").slice(0, 6);
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${secret}:${payload}:${nonce}`
  );
  const sig = digest.slice(0, 8).toUpperCase();
  return `APP-${nonce}-${sig}`;
}

/**
 * One-per-entry key that stops double submissions. Uses getRandomValues, which (unlike
 * crypto.randomUUID) also works on plain http:// pages, e.g. testing from a phone on your LAN.
 */
export function newIdempotencyKey(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

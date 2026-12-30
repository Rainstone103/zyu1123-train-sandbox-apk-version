/**
 * Toy cloud storage keeps a short value under every key. A table is far too big for one key,
 * so it is gzipped, written as Base64 and cut into chunks that each fit well inside 1 KiB.
 */

import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';

export const CHUNK_SIZE = 900;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Map<string, number>();
for (let i = 0; i < ALPHABET.length; i++) LOOKUP.set(ALPHABET[i]!, i);

function toBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    parts.push(
      ALPHABET[a >> 2]!,
      ALPHABET[((a & 3) << 4) | (b >> 4)]!,
      i + 1 < bytes.length ? ALPHABET[((b & 15) << 2) | (c >> 6)]! : '=',
      i + 2 < bytes.length ? ALPHABET[c & 63]! : '=',
    );
  }
  return parts.join('');
}

function fromBase64(text: string): Uint8Array {
  if (text.length % 4 !== 0) throw new Error('bad cloud chunk length');
  const bytes = new Uint8Array((text.length / 4) * 3);
  let at = 0;
  for (let i = 0; i < text.length; i += 4) {
    const a = LOOKUP.get(text[i]!);
    const b = LOOKUP.get(text[i + 1]!);
    const c = text[i + 2] === '=' ? 0 : LOOKUP.get(text[i + 2]!);
    const d = text[i + 3] === '=' ? 0 : LOOKUP.get(text[i + 3]!);
    if (a === undefined || b === undefined || c === undefined || d === undefined) throw new Error('bad cloud chunk alphabet');
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    bytes[at++] = n >> 16;
    if (text[i + 2] !== '=') bytes[at++] = (n >> 8) & 255;
    if (text[i + 3] !== '=') bytes[at++] = n & 255;
  }
  return bytes.slice(0, at);
}

/** A short stable checksum, just to catch a half-written or mismatched set of chunks. */
export function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export interface PackedText {
  /** Base64 strings, each at most CHUNK_SIZE characters long. */
  chunks: string[];
  /** Checksum and length of the whole Base64 string. */
  hash: string;
  length: number;
}

export function packText(text: string): PackedText {
  const zipped = gzipSync(strToU8(text), { level: 9 });
  const encoded = toBase64(zipped);
  const chunks: string[] = [];
  for (let i = 0; i < encoded.length; i += CHUNK_SIZE) chunks.push(encoded.slice(i, i + CHUNK_SIZE));
  return { chunks, hash: checksum(encoded), length: encoded.length };
}

export function unpackText(chunks: readonly string[], expected?: { hash?: string; length?: number }): string | null {
  const encoded = chunks.join('');
  if (expected?.length !== undefined && encoded.length !== expected.length) return null;
  if (expected?.hash !== undefined && checksum(encoded) !== expected.hash) return null;
  try {
    return strFromU8(gunzipSync(fromBase64(encoded)));
  } catch {
    return null;
  }
}

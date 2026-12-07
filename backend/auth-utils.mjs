import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64);
  return { salt, hash: hash.toString('hex') };
}

export async function verifyPassword(password, salt, expectedHash) {
  const actual = await scrypt(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function tokenDigest(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function getBearerToken(request) {
  const match = /^Bearer\s+([A-Za-z0-9_-]{40,})$/i.exec(request.headers.authorization || '');
  return match ? match[1] : '';
}

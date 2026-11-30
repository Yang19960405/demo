import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
const parameters = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) => scrypt(password, salt, 32, parameters, (error, key) => error ? reject(error) : resolve(key)));
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16), key = await derive(password, salt);
  return `scrypt$32768$8$1$${salt.toString('hex')}$${key.toString('hex')}`;
}
// Unknown accounts still perform the same expensive derivation; errors never disclose account existence.
const dummy = 'scrypt$32768$8$1$' + '00'.repeat(16) + '$' + '00'.repeat(32);
export async function verifyPassword(password: string, stored: string = dummy): Promise<boolean> {
  const parsed = /^scrypt\$32768\$8\$1\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(stored);
  if (!parsed) { await derive(password, Buffer.alloc(16)); return false; }
  const actual = await derive(password, Buffer.from(parsed[1]!, 'hex'));
  return timingSafeEqual(actual, Buffer.from(parsed[2]!, 'hex'));
}

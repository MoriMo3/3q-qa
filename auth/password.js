const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const deriveKey = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

function validPassword(password) {
  return typeof password === 'string' &&
    Buffer.byteLength(password, 'utf8') >= 8 &&
    Buffer.byteLength(password, 'utf8') <= 128;
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt, 64, options);
  return salt.toString('hex') + ':' + key.toString('hex');
}

async function verifyPassword(password, stored) {
  const [salt, expected] = stored ? stored.split(':') : ['00'.repeat(16), '00'.repeat(64)];
  const key = await deriveKey(password, Buffer.from(salt, 'hex'), 64, options);
  return timingSafeEqual(key, Buffer.from(expected, 'hex')) && Boolean(stored);
}

module.exports = { validPassword, hashPassword, verifyPassword };

const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

/**
 * Derive a deterministic 32-byte AES-256 key from the configured secret string.
 */
function deriveKey(secretKey) {
  if (!secretKey || typeof secretKey !== 'string' || !secretKey.trim()) {
    throw new Error('SSO_SECRET_KEY is not configured.');
  }
  return crypto.createHash('sha256').update(secretKey.trim(), 'utf8').digest();
}

/**
 * Encrypt a JSON-serializable SSO payload into a URL-safe base64url token.
 */
function encryptSsoToken(payload, secretKey) {
  const key = deriveKey(secretKey);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const plaintext = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const packed = `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
  return Buffer.from(packed, 'utf8').toString('base64url');
}

/**
 * Decrypt and validate an incoming SSO token.
 * Supports base64url-wrapped or raw `ivHex:authTagHex:cipherHex` tokens.
 */
function decryptSsoToken(token, secretKey) {
  if (!token || typeof token !== 'string') {
    throw new Error('SSO token is required.');
  }

  const key = deriveKey(secretKey);
  let packed = token.trim();

  if (!packed.includes(':')) {
    try {
      packed = Buffer.from(packed, 'base64url').toString('utf8');
    } catch (e) {
      throw new Error('Invalid SSO token encoding.');
    }
  }

  const parts = packed.split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed SSO token.');
  }

  const [ivHex, authTagHex, cipherHex] = parts;
  let payload;
  try {
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const encrypted = Buffer.from(cipherHex, 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
    payload = JSON.parse(decrypted);
  } catch (err) {
    throw new Error('Invalid or tampered SSO token.');
  }

  if (!payload || typeof payload !== 'object' || !payload.email || typeof payload.email !== 'string') {
    throw new Error('SSO token payload is missing a valid email.');
  }

  if (payload.exp !== undefined && payload.exp !== null) {
    const expNum = Number(payload.exp);
    if (!Number.isFinite(expNum)) {
      throw new Error('SSO token expiration timestamp is invalid.');
    }
    const expMs = expNum < 1e12 ? expNum * 1000 : expNum;
    if (Date.now() > expMs) {
      throw new Error('SSO token has expired.');
    }
  }

  return payload;
}

module.exports = {
  encryptSsoToken,
  decryptSsoToken
};

/**
 * API Key 加密工具
 * 使用 Web Crypto API (PBKDF2 + AES-GCM)
 */

const ITERATIONS = 100000;
const KEY_LENGTH = 256;

/**
 * 使用用户口令加密 API Key
 * @param {string} apiKey - 要加密的 API Key
 * @param {string} password - 用户设置的本地密码
 * @returns {Promise<{encrypted: Uint8Array, iv: Uint8Array, salt: Uint8Array}>}
 */
export async function encryptApiKey(apiKey, password) {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const keyMaterial = await crypto.subtle.importKey(
    'raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']
  );

  const cryptoKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: KEY_LENGTH },
    false,
    ['encrypt']
  );

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    encoder.encode(apiKey)
  );

  return {
    encrypted: new Uint8Array(encrypted),
    iv,
    salt,
  };
}

/**
 * 使用用户口令解密 API Key
 * @param {Uint8Array} encrypted - 密文
 * @param {Uint8Array} iv - 初始化向量
 * @param {Uint8Array} salt - 盐值
 * @param {string} password - 用户设置的本地密码
 * @returns {Promise<string>}
 */
export async function decryptApiKey(encrypted, iv, salt, password) {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const keyMaterial = await crypto.subtle.importKey(
    'raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']
  );

  const cryptoKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: KEY_LENGTH },
    false,
    ['decrypt']
  );

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    encrypted
  );

  return decoder.decode(decrypted);
}

/**
 * 将 Uint8Array 转换为 Base64 字符串（用于存储）
 */
export function arrayToBase64(arr) {
  const binary = Array.from(arr).map(b => String.fromCharCode(b)).join('');
  return btoa(binary);
}

/**
 * 将 Base64 字符串转换为 Uint8Array
 */
export function base64ToArray(base64) {
  const binary = atob(base64);
  const arr = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    arr[i] = binary.charCodeAt(i);
  }
  return arr;
}

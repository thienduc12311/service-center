import * as Crypto from 'expo-crypto';

/**
 * The two WebCrypto calls Supabase's PKCE flow makes, backed by expo-crypto.
 * React Native has no `crypto.subtle`; without it supabase-js quietly falls
 * back to a "plain" code challenge (the verifier itself in the authorize
 * URL), and without `crypto` at all to a Math.random verifier. Only fills in
 * what is missing.
 */
type CryptoLike = {
  getRandomValues?: <T extends ArrayBufferView | null>(array: T) => T;
  subtle?: { digest?: (algorithm: AlgorithmIdentifier, data: BufferSource) => Promise<ArrayBuffer> };
};

const SHA256_NAMES = new Set(['SHA-256', 'sha-256', 'SHA256']);

export const installWebCrypto = (): void => {
  const scope = globalThis as unknown as { crypto?: CryptoLike };
  const target: CryptoLike = scope.crypto ?? {};
  if (typeof target.getRandomValues !== 'function') {
    target.getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
      if (array) Crypto.getRandomValues(array as unknown as Uint8Array);
      return array;
    };
  }
  if (!target.subtle || typeof target.subtle.digest !== 'function') {
    target.subtle = {
      ...target.subtle,
      digest: (algorithm, data) => {
        const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
        if (!SHA256_NAMES.has(name)) return Promise.reject(new Error(`Unsupported digest: ${name}`));
        return Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data);
      },
    };
  }
  if (!scope.crypto) scope.crypto = target;
};

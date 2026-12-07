import { bytesToHex } from '../hex';
import { HashAlgorithm } from './algorithm';

export async function hash(algorithm: HashAlgorithm, content: Uint8Array) {
  const hashBuffer = await crypto.subtle.digest(
    algorithm === 'sha1' ? 'SHA-1' : 'SHA-256',
    content
  );
  return bytesToHex(new Uint8Array(hashBuffer));
}

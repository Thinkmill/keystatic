import { createHash } from 'crypto';
import { HashAlgorithm } from './algorithm';

export async function hash(algorithm: HashAlgorithm, content: Uint8Array) {
  return createHash(algorithm).update(content).digest('hex');
}

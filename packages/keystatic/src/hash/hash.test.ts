/** @vitest-environment node */
import { expect, test } from 'vitest';
import { hash as hashNode } from './node';
import { hash as hashWebcrypto } from './webcrypto';
import { webcrypto } from 'crypto';

// globalThis.crypto is only set in newer node versions
if (!globalThis.crypto) {
  // @ts-ignore
  globalThis.crypto = webcrypto;
}

const textEncoder = new TextEncoder();

const input = textEncoder.encode('aasdfasdfasdfasdfasdf');
test.each([
  ['sha1', '9197bfff72ce789d81b6af2c065cfc200c6f1085'],
  [
    'sha256',
    'bc011757e57497c5ec1f6a1f7610491ac116274053dc067394dadf765a70cff5',
  ],
] as const)(
  '%s matches in Node and Web Crypto',
  async (algorithm, expected) => {
    expect(await hashNode(algorithm, input)).toEqual(expected);
    expect(await hashWebcrypto(algorithm, input)).toEqual(expected);
  }
);

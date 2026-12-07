export type HashAlgorithm = 'sha1' | 'sha256';

export function getHashAlgorithm(oid: string): HashAlgorithm {
  switch (oid.length) {
    case 40:
      return 'sha1';
    case 64:
      return 'sha256';
    default:
      throw new Error(`Unsupported Git object ID length: ${oid.length}`);
  }
}

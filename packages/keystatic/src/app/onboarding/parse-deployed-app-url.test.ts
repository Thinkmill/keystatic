import { expect, test } from 'vitest';
import { parseDeployedAppURL } from './parse-deployed-app-url';

test('parses absolute http(s) URLs', () => {
  expect(parseDeployedAppURL('https://example.com')?.origin).toBe(
    'https://example.com'
  );
  expect(parseDeployedAppURL('http://localhost:3000')?.origin).toBe(
    'http://localhost:3000'
  );
  expect(parseDeployedAppURL('https://example.com/base')?.origin).toBe(
    'https://example.com'
  );
});

test('returns null for incomplete values', () => {
  expect(parseDeployedAppURL('')).toBeNull();
  expect(parseDeployedAppURL('h')).toBeNull();
  expect(parseDeployedAppURL('example.com')).toBeNull();
});

test('returns null for URLs that are not http(s)', () => {
  expect(parseDeployedAppURL('mailto:hello@example.com')).toBeNull();
  expect(parseDeployedAppURL('data:text/plain,hello')).toBeNull();
});

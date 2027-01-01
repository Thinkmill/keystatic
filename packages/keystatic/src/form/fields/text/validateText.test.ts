import { describe, expect, test } from 'vitest';
import { FieldDataError } from '../error';
import { text } from './index';
import { validateText } from './validateText';

describe('validateText', () => {
  const yearPattern = { regex: /^\d{4}$/ };

  test('skips pattern validation when value is empty and optional', () => {
    expect(
      validateText('', 0, Infinity, 'Year', undefined, yearPattern)
    ).toBeUndefined();
  });

  test('validates non-empty values against pattern', () => {
    expect(
      validateText('abc', 0, Infinity, 'Year', undefined, yearPattern)
    ).toBe('Year must match the pattern /^\\d{4}$/');
    expect(
      validateText('abc', 0, Infinity, 'Year', undefined, {
        regex: /^\d{4}$/,
        message: 'Must be a 4-digit year',
      })
    ).toBe('Must be a 4-digit year');
    expect(
      validateText('2026', 0, Infinity, 'Year', undefined, yearPattern)
    ).toBeUndefined();
  });

  test('still rejects empty values when min is greater than 0', () => {
    expect(validateText('', 1, Infinity, 'Year', undefined, yearPattern)).toBe(
      'Year must not be empty'
    );
    expect(validateText('', 2, Infinity, 'Year', undefined, yearPattern)).toBe(
      'Year must be at least 2 characters long'
    );
  });

  test('still rejects empty values when slugInfo is provided', () => {
    expect(
      validateText(
        '',
        0,
        Infinity,
        'Slug',
        { slugs: new Set(), glob: '*' },
        { regex: /^[a-z-]+$/ }
      )
    ).toBe('Slug must not be empty');
  });
});

describe('fields.text pattern validation', () => {
  test('allows empty values for optional text fields with a pattern', () => {
    const field = text({
      label: 'Year',
      validation: {
        pattern: {
          regex: /^\d{4}$/,
          message: 'Must be a 4-digit year',
        },
      },
    });

    expect(field.parse(undefined, undefined)).toBe('');
    expect(field.validate('', undefined)).toBe('');
    expect(field.reader.parse(undefined)).toBe('');
    expect(field.reader.parse('')).toBe('');
    expect(field.reader.parse('2026')).toBe('2026');
    expect(() => field.reader.parse('abc')).toThrow(FieldDataError);
    expect(() => field.reader.parse('abc')).toThrow('Must be a 4-digit year');
    expect(() => field.validate('abc', undefined)).toThrow(
      'Must be a 4-digit year'
    );
  });

  test('allows empty values with explicit isRequired: false and min: 0', () => {
    const field = text({
      label: 'Year',
      validation: {
        isRequired: false,
        length: { min: 0 },
        pattern: { regex: /^\d{4}$/ },
      },
    });

    expect(field.reader.parse(undefined)).toBe('');
    expect(field.reader.parse('2026')).toBe('2026');
    expect(() => field.reader.parse('abc')).toThrow(FieldDataError);
  });

  test('rejects empty values when isRequired is true', () => {
    const field = text({
      label: 'Year',
      validation: {
        isRequired: true,
        pattern: { regex: /^\d{4}$/ },
      },
    });

    expect(() => field.reader.parse(undefined)).toThrow(
      'Year must not be empty'
    );
    expect(() => field.validate('', undefined)).toThrow(
      'Year must not be empty'
    );
  });

  test('rejects empty values when length.min is set', () => {
    const field = text({
      label: 'Year',
      validation: {
        length: { min: 1 },
        pattern: { regex: /^\d{4}$/ },
      },
    });

    expect(() => field.reader.parse(undefined)).toThrow(
      'Year must not be empty'
    );
  });

  test('rejects empty values when used as a slug field', () => {
    const field = text({
      label: 'Slug',
      validation: {
        pattern: { regex: /^[a-z-]+$/ },
      },
    });

    expect(() =>
      field.validate('', { slugField: { slugs: new Set(), glob: '*' } })
    ).toThrow('Slug must not be empty');
    expect(() =>
      field.reader.parseWithSlug(undefined, { slug: '', glob: '*' })
    ).toThrow('Slug must not be empty');
  });
});

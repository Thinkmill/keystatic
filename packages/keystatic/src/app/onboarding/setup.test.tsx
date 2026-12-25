import { KeystarProvider } from '@keystar/ui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';

import { KeystaticSetup } from './setup';

function setup() {
  const { container } = render(
    <KeystarProvider>
      <KeystaticSetup
        config={{ storage: { kind: 'github', repo: 'owner/name' } }}
      />
    </KeystarProvider>
  );
  return {
    user: userEvent.setup(),
    input: screen.getByLabelText('Deployed App URL'),
    button: screen.getByRole('button', { name: 'Create GitHub App' }),
    getManifest: () =>
      JSON.parse(
        container.querySelector<HTMLInputElement>('input[name="manifest"]')!
          .value
      ),
  };
}

test('the deployed URL can be typed', async () => {
  const { user, input, button, getManifest } = setup();
  await user.type(input, 'https://example.com');
  expect(input).toHaveValue('https://example.com');
  expect(button).toBeEnabled();
  expect(getManifest().url).toBe('https://example.com/keystatic');
  expect(getManifest().callback_urls).toContain(
    'https://example.com/api/keystatic/github/oauth/callback'
  );
});

test('the deployed URL can be left blank', () => {
  const { button, getManifest } = setup();
  expect(button).toBeEnabled();
  expect(getManifest().url).toBe(`${window.location.origin}/keystatic`);
  expect(getManifest().callback_urls).toHaveLength(2);
});

test.each(['example.com', 'localhost:3000'])(
  'an invalid deployed URL (%s) shows an error and cannot be submitted',
  async value => {
    const { user, input, button } = setup();
    await user.type(input, value);
    expect(button).toBeDisabled();
    expect(screen.queryByText(/Enter a full URL/)).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByText(/Enter a full URL/)).toBeInTheDocument();
  }
);

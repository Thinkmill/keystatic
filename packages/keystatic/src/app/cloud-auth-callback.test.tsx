import { render, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Config } from '../config';
import { KeystaticCloudAuthCallback } from './cloud-auth-callback';
import { RouterProvider } from './router';

const config: Config = {
  storage: { kind: 'cloud' },
  cloud: { project: 'team/project' },
};

const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
  Response.json({
    access_token: 'access-token',
    token_type: 'bearer',
    expires_in: 3600,
  })
);

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  localStorage.setItem(
    'keystatic-cloud-state',
    JSON.stringify({ state: 'the-state', from: '', code_verifier: 'verifier' })
  );
  window.history.replaceState(
    null,
    '',
    '/keystatic/cloud/oauth/callback?code=the-code&state=the-state'
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

// An authorization code can only be exchanged once: Keystatic Cloud rejects a
// second exchange with `invalid_grant`, which the callback shows as an error.
async function expectOneTokenExchange() {
  await waitFor(() => expect(window.location.pathname).toBe('/keystatic/'));
  expect(localStorage.getItem('keystatic-cloud-access-token')).not.toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(
    new URLSearchParams(String(fetchMock.mock.calls[0][1].body)).get('code')
  ).toBe('the-code');
}

test('exchanges the authorization code once in StrictMode', async () => {
  render(
    <StrictMode>
      <RouterProvider>
        <KeystaticCloudAuthCallback config={config} />
      </RouterProvider>
    </StrictMode>
  );
  await expectOneTokenExchange();
});

test('exchanges the authorization code once when the router re-renders', async () => {
  const { rerender } = render(
    <RouterProvider>
      <KeystaticCloudAuthCallback config={config} />
    </RouterProvider>
  );
  // without the React Compiler (as in these tests) a re-render of RouterProvider gives the callback a new router object
  rerender(
    <RouterProvider>
      <KeystaticCloudAuthCallback config={config} />
    </RouterProvider>
  );
  await expectOneTokenExchange();
});

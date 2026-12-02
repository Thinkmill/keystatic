/** @vitest-environment jsdom */
import { KeystarProvider } from '@keystar/ui/core';
import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import ResizeObserver from 'resize-observer-polyfill';
import { describe, expect, test } from 'vitest';

import { fields } from '../../api';
import { usePreviewProps } from '../../../app/preview-props';
import { ArrayFieldInput } from './ui';

globalThis.ResizeObserver ??= ResizeObserver;

const schema = fields.array(fields.text({ label: 'Name' }), {
  label: 'Tags',
  itemLabel: item => item.value || 'Empty',
});

function TestArrayField() {
  const [state, setState] = useState<readonly string[]>(['First', 'Second']);
  const previewProps = usePreviewProps(schema, setState, state);
  return (
    <KeystarProvider>
      <ArrayFieldInput
        {...previewProps}
        autoFocus={false}
        forceValidation={false}
      />
    </KeystarProvider>
  );
}

describe('ArrayFieldInput', () => {
  test('opens edit dialog from row edit button and allows dismissing it', async () => {
    const user = userEvent.setup();
    render(<TestArrayField />);

    const editButtons = screen.getAllByRole('button', { name: 'Edit' });
    expect(editButtons).toHaveLength(2);

    await user.click(editButtons[1]);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Edit item' })
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue('Second')).toBeInTheDocument();

    const dismissButton = screen.getByRole('button', { name: 'Dismiss' });
    await user.click(dismissButton);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});

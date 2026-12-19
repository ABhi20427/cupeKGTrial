import React from 'react';
import { render, screen } from '@testing-library/react';
import { FormattedText } from './MessageGroup';

test('bot replies render emphasis and bullet lists instead of raw markdown', () => {
  const { container } = render(
    <FormattedText text={'**Getting to Hampi**\n• **By air**: Ballari\n• *By train*: Hosapete\n_Confirm before you go._'} />
  );
  expect(screen.getByText('Getting to Hampi').tagName).toBe('STRONG');
  expect(container.querySelectorAll('li')).toHaveLength(2);
  expect(screen.getByText('By train').tagName).toBe('EM');
  expect(screen.getByText('Confirm before you go.').tagName).toBe('EM');
  expect(container.textContent).not.toContain('**');
});

test('text with markup characters is shown as text, never as HTML', () => {
  const { container } = render(<FormattedText text={'<img src=x onerror=alert(1)> 2*3 = 6'} />);
  expect(container.querySelector('img')).toBeNull();
  expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
});

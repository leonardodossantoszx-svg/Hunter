import { expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from './App';

test('renders Hunter Ice game', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  render(<App />);
  expect(screen.getByLabelText(/campo de batalha hunter ice/i)).toBeDefined();
  expect(screen.getByRole('button', { name: /iniciar missão/i })).toBeDefined();
});

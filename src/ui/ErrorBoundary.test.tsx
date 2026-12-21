// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorBoundary } from './ErrorBoundary';

function Boom({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Kaboom test error');
  }
  return <div data-testid="safe-child">All good</div>;
}

describe('ErrorBoundary', () => {
  it('renders children normally when no error is thrown', () => {
    render(
      <ErrorBoundary>
        <Boom shouldThrow={false} />
      </ErrorBoundary>
    );
    expect(screen.getByTestId('safe-child')).toBeInTheDocument();
  });

  it('catches render errors, shows fallback, and recovers on reset', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onReset = vi.fn();

    const { rerender } = render(
      <ErrorBoundary fallbackTitle="Oops" onReset={onReset} resetLabel="Retry">
        <Boom shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByTestId('error-boundary-fallback')).toBeInTheDocument();
    expect(screen.getByText('Oops')).toBeInTheDocument();
    expect(screen.getByText('Kaboom test error')).toBeInTheDocument();

    rerender(
      <ErrorBoundary fallbackTitle="Oops" onReset={onReset} resetLabel="Retry">
        <Boom shouldThrow={false} />
      </ErrorBoundary>
    );
    fireEvent.click(screen.getByTestId('error-boundary-reset'));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('safe-child')).toBeInTheDocument();
    errorSpy.mockRestore();
  });
});

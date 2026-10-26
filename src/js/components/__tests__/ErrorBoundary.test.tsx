import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockReportError = jest.fn();
jest.mock('@/util/report-error', () => ({
  reportError: (...args: unknown[]) => mockReportError(...args),
}));

import { ErrorBoundary } from '../ErrorBoundary';

const Boom = ({ when }: { when: boolean }) => {
  if (when) throw new Error('kaboom');
  return <div>fine</div>;
};

describe('ErrorBoundary', () => {
  beforeEach(() => {
    mockReportError.mockClear();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('renders its children while nothing throws', () => {
    render(
      <ErrorBoundary name="x">
        <Boom when={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByText('fine')).toBeInTheDocument();
    expect(mockReportError).not.toHaveBeenCalled();
  });

  it('shows nothing by default when a child throws, and reports it', () => {
    const { container } = render(
      <ErrorBoundary name="side-panel">
        <Boom when />
      </ErrorBoundary>,
    );
    expect(container).toBeEmptyDOMElement();
    expect(mockReportError).toHaveBeenCalledWith('side-panel', expect.any(Error), expect.anything());
  });

  it('renders the fallback and lets it retry', () => {
    let when = true;
    const { rerender } = render(
      <ErrorBoundary name="x" fallback={(retry) => <button onClick={retry}>again</button>}>
        <Boom when={when} />
      </ErrorBoundary>,
    );
    expect(screen.getByText('again')).toBeInTheDocument();
    when = false;
    rerender(
      <ErrorBoundary name="x" fallback={(retry) => <button onClick={retry}>again</button>}>
        <Boom when={when} />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByText('again'));
    expect(screen.getByText('fine')).toBeInTheDocument();
  });

  it('tries again when the reset key changes', () => {
    const { rerender } = render(
      <ErrorBoundary name="x" resetKey="/a" fallback={<i>broken</i>}>
        <Boom when />
      </ErrorBoundary>,
    );
    expect(screen.getByText('broken')).toBeInTheDocument();
    rerender(
      <ErrorBoundary name="x" resetKey="/b" fallback={<i>broken</i>}>
        <Boom when={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByText('fine')).toBeInTheDocument();
  });
});

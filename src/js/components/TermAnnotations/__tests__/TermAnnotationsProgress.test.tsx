import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import { isTermAnnotationsLoading, TermAnnotationsProgress } from '../TermAnnotationsProgress';

// Rendered with the real sikhi-ui Tooltip.

describe('TermAnnotationsProgress', () => {
  it('says phrases are being looked for, and says more when tapped', () => {
    render(<TermAnnotationsProgress phase="identifying" />);
    expect(screen.getByRole('status')).toHaveTextContent('Looking for phrases…');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Looking for phrases…' }));
    expect(screen.getByRole('tooltip')).toHaveTextContent('need explaining');
  });

  it('says the explanations are loading once the phrases are underlined', () => {
    render(<TermAnnotationsProgress phase="explaining" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading explanations…');
  });

  it.each(['done', 'failed', null] as const)('shows nothing once %s', (phase) => {
    expect(isTermAnnotationsLoading(phase)).toBe(false);
    const { container } = render(<TermAnnotationsProgress phase={phase} />);
    expect(container).toBeEmptyDOMElement();
  });
});

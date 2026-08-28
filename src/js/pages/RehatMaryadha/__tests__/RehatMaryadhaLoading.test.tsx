import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

interface PageLoaderMockProps {
  children: (state: { data: undefined; loading: boolean }) => React.ReactNode;
}

interface SkeletonMockProps {
  className?: string;
  variant?: string;
}

jest.mock('../../PageLoader', () => ({
  __esModule: true,
  default: ({ children }: PageLoaderMockProps) => children({
    data: undefined,
    loading: true,
  }),
}));

jest.mock('@sikhi-ui/core', () => ({
  Accordion: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AccordionItem: ({ children, title }: { children: React.ReactNode; title: React.ReactNode }) => (
    <div>{title}{children}</div>
  ),
  FatehLinkBar: () => null,
  Icon: () => null,
  PrimaryButton: ({ children }: { children: React.ReactNode }) => <button>{children}</button>,
  Skeleton: ({ className, variant = 'text' }: SkeletonMockProps) => (
    <div
      aria-hidden="true"
      className={className}
      data-testid="skeleton"
      data-variant={variant}
    />
  ),
}));

jest.mock('next/navigation', () => ({
  usePathname: () => '/rehat-maryadha',
}));

jest.mock('@/routes', () => ({
  ROUTES: { REHAT_MARYADA: '/rehat-maryadha' },
}));

jest.mock('@/util/analytics', () => ({
  pageView: jest.fn(),
  trackEvent: jest.fn(),
  ACTIONS: jest.requireActual('../../../util/analytics').ACTIONS,
}));

jest.mock('@/util/url', () => ({
  getTrailingParameter: () => '',
}));

import RehatMaryadha from '../index';

describe('Rehat Maryadha loading state', () => {
  it('renders an accessible page-shaped skeleton instead of a spinner', () => {
    const { container } = render(<RehatMaryadha />);

    const status = screen.getByRole('status', {
      name: 'Loading Rehat Maryadha',
    });

    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelector('.spinner')).not.toBeInTheDocument();
    expect(container.querySelector('.maryada-skeleton__hero')).toBeInTheDocument();
    expect(container.querySelector('.maryada-skeleton__intro')).toBeInTheDocument();
    expect(container.querySelectorAll('.maryada-skeleton__chapter')).toHaveLength(5);
    expect(screen.getAllByTestId('skeleton')).toHaveLength(29);
  });
});

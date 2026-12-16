import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockContext = {
  shabadData: { type: 'shabad', info: { shabadId: 1 }, gurbani: [] },
  handleCopyAll: jest.fn(),
  isDeepDivePicking: false,
  setDeepDivePicking: jest.fn(),
};
const mockClickEvent = jest.fn();
const mockExplainOpenShabad = jest.fn();
let mockCanExplain = true;
// A Sundar Gutka bani's actions; `baaniId` undefined means a regular shabad.
const mockBani = {
  isSundarGutka: false,
  baaniId: undefined as number | undefined,
  isInMultiView: false,
  toggleMultiView: jest.fn(),
  addToPothi: jest.fn(),
};

jest.mock('react-redux', () => ({ useDispatch: () => jest.fn() }));
jest.mock('next/navigation', () => ({ usePathname: () => '/shabad' }));
jest.mock('@/hooks', () => ({
  useShabadContext: () => mockContext,
  useShabadFavouriteAction: () => ({ isUserFavourite: false, handleFavourite: jest.fn() }),
  useMultiView: () => ({
    addShabadToMultiView: jest.fn(),
    removeShabadFromMultiView: jest.fn(),
    isShabadInMultiView: () => false,
  }),
  useSundarGutkaBaniActions: () => mockBani,
}));
jest.mock('@/hooks/use-explainable-shabad', () => ({
  useExplainOpenShabad: () => (mockCanExplain ? mockExplainOpenShabad : null),
}));
jest.mock('@/features/actions', () => ({}));
jest.mock('@/features/pothi/pothiSlice', () => ({ setStagedBani: jest.fn() }));
jest.mock('@/util', () => ({
  clickEvent: (...args: unknown[]) => mockClickEvent(...args),
  ACTIONS: { DEEP_DIVE_MODE_TOGGLED: 'deep_dive_mode_toggled' },
  multiviewFormattedShabad: () => null,
}));
jest.mock('@khalisfoundation/sikhi-ui', () => ({
  Icon: ({ name }: { name: string }) => <i data-icon={name} />,
  PrimaryButton: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  // The popup as a flat list of its items, always open.
  PopupMenu: ({ items, children }: any) => (
    <div>
      {children}
      <ul>
        {items.map((item: any) => (
          <li key={item.key}>
            <button type="button" onClick={item.onClick}>
              {item.icon}
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  ),
}));

import { ShabadActions } from '../ShabadActions';
import { DesktopPageContext } from '@/util/desktop-page';

describe('ShabadActions deep dive', () => {
  beforeEach(() => {
    mockContext.isDeepDivePicking = false;
    mockContext.setDeepDivePicking.mockClear();
    mockClickEvent.mockClear();
  });

  it.each(['menu', 'icons'] as const)('turns deep dive mode on from the %s overflow', (mode) => {
    render(<ShabadActions mode={mode} />);
    const item = screen.getByRole('button', { name: 'Explore Gurbani' });
    expect(item).not.toHaveTextContent('Beta');
    // Last in the desktop overflow; just ahead of "Report a Problem" on mobile.
    const labels = screen.getAllByRole('listitem').map((li) => li.textContent);
    const expectedNext = mode === 'menu' ? 'Report a Problem' : undefined;
    const deepDiveIndex = labels.findIndex((label) => label?.includes('Explore Gurbani'));
    expect(labels[deepDiveIndex + 1]).toBe(expectedNext);
    expect(item.querySelector('[data-icon="sparkles"]')).not.toBeNull();
    fireEvent.click(item);
    expect(mockContext.setDeepDivePicking).toHaveBeenCalledWith(true);
    expect(mockClickEvent).toHaveBeenCalledWith({ action: 'deep_dive_mode_toggled', label: 'on' });
  });

  it('offers to leave the mode once it is on', () => {
    mockContext.isDeepDivePicking = true;
    render(<ShabadActions mode="menu" />);
    expect(screen.queryByRole('button', { name: 'Explore Gurbani' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Exit Explore Gurbani' }));
    expect(mockContext.setDeepDivePicking).toHaveBeenCalledWith(false);
  });
});

describe('ShabadActions explain', () => {
  beforeEach(() => {
    mockCanExplain = true;
    mockContext.isDeepDivePicking = false;
    mockExplainOpenShabad.mockClear();
  });

  it.each(['menu', 'icons'] as const)(
    'offers "Explain this Shabad" in the %s overflow, just ahead of Explore Gurbani',
    (mode) => {
      render(<ShabadActions mode={mode} />);
      const labels = screen.getAllByRole('listitem').map((li) => li.textContent);
      const explainIndex = labels.indexOf('Explain this Shabad');
      expect(explainIndex).toBeGreaterThanOrEqual(0);
      expect(labels[explainIndex + 1]).toBe('Explore Gurbani');
      fireEvent.click(screen.getByRole('button', { name: 'Explain this Shabad' }));
      expect(mockExplainOpenShabad).toHaveBeenCalledTimes(1);
    },
  );

  it('leaves it out when there is no single shabad to explain', () => {
    mockCanExplain = false;
    render(<ShabadActions mode="menu" />);
    expect(screen.queryByRole('button', { name: 'Explain this Shabad' })).not.toBeInTheDocument();
  });
});

describe('ShabadActions on a Sundar Gutka bani', () => {
  beforeEach(() => {
    Object.assign(mockBani, { isSundarGutka: true, baaniId: 2, isInMultiView: false });
    mockBani.toggleMultiView.mockClear();
    mockBani.addToPothi.mockClear();
  });
  afterAll(() => Object.assign(mockBani, { isSundarGutka: false, baaniId: undefined }));

  it('adds the bani to Multi View', () => {
    render(<ShabadActions mode="icons" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to Multi View' }));
    expect(mockBani.toggleMultiView).toHaveBeenCalledTimes(1);
  });

  it('offers to remove the bani once it is in Multi View', () => {
    mockBani.isInMultiView = true;
    render(<ShabadActions mode="icons" />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove from Multi View' }));
    expect(mockBani.toggleMultiView).toHaveBeenCalledTimes(1);
  });

  it.each(['menu', 'icons'] as const)('adds the bani to a Pothi from the %s overflow', (mode) => {
    render(<ShabadActions mode={mode} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to Pothi' }));
    expect(mockBani.addToPothi).toHaveBeenCalledTimes(1);
  });
});

describe('ShabadActions on the pages the desktop app serves', () => {
  it.each(['menu', 'icons'] as const)('shows no %s: favourites, share and the rest need the site', (mode) => {
    render(
      <DesktopPageContext.Provider value>
        <ShabadActions mode={mode} />
      </DesktopPageContext.Provider>,
    );
    expect(screen.queryByRole('button', { name: /share/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /favourites/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  });

  it('shows them on the site', () => {
    render(<ShabadActions mode="icons" />);
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument();
  });
});

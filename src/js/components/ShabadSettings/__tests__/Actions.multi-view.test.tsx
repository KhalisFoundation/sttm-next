import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockDispatch = jest.fn();
const mockAddShabad = jest.fn();
const mockRemoveShabad = jest.fn();
let mockShabadInMultiView = false;
let mockPathname = '/shabad';
const mockBani = {
  baaniId: undefined as number | undefined,
  isInMultiView: false,
  toggleMultiView: jest.fn(),
  addToPothi: jest.fn(),
};

jest.mock('react-redux', () => ({ useDispatch: () => mockDispatch }));
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }));
jest.mock('@/hooks', () => ({
  useShabadContext: () => ({
    shabadData: { type: 'shabad', info: { shabadId: 1 }, gurbani: [{ verseId: 1 }] },
    handleCopyAll: jest.fn(),
  }),
  useShabadFavouriteAction: () => ({ isUserFavourite: false, handleFavourite: jest.fn() }),
  useMultiView: () => ({
    addShabadToMultiView: mockAddShabad,
    removeShabadFromMultiView: mockRemoveShabad,
    isShabadInMultiView: () => mockShabadInMultiView,
  }),
  useSundarGutkaBaniActions: () => mockBani,
}));
jest.mock('@/features/actions', () => ({
  setGurbaniVerses: jest.fn(),
  setModalOpen: jest.fn(),
  setFullScreenMode: jest.fn(),
  closeSettingsPanel: () => ({ type: 'CLOSE_SETTINGS_PANEL' }),
}));
jest.mock('@/features/pothi/pothiSlice', () => ({ setStagedBani: jest.fn() }));
jest.mock('@/util', () => ({
  getAng: jest.fn(),
  getSourceId: jest.fn(),
  toAngURL: jest.fn(),
  shortenURL: jest.fn(),
  copyToClipboard: jest.fn(),
  showToast: jest.fn(),
  clickEvent: jest.fn(),
  ACTIONS: {},
  toggleFullScreenMode: jest.fn(),
  multiviewFormattedShabad: () => ({ verseId: 1, shabadId: 1, verse: 'ੴ', url: 'shabad?id=1' }),
}));
jest.mock('@/constants', () => ({ TEXTS: {} }));
jest.mock('@khalisfoundation/sikhi-ui', () => ({
  Icon: ({ name }: { name: string }) => <i data-icon={name} />,
  PrimaryButton: ({ children, onClick }: any) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  ScrollRow: ({ children }: any) => <div>{children}</div>,
}));

import { Actions } from '../Actions';

const CLOSE = { type: 'CLOSE_SETTINGS_PANEL' };

describe('Settings dialog: Multi View', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockShabadInMultiView = false;
    mockPathname = '/shabad';
    mockBani.baaniId = undefined;
    mockBani.isInMultiView = false;
  });

  it('closes the dialog when adding a shabad, so the Multi View panel is seen', () => {
    render(<Actions />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to Multi View' }));
    expect(mockAddShabad).toHaveBeenCalled();
    expect(mockDispatch).toHaveBeenCalledWith(CLOSE);
  });

  it('keeps the dialog open when removing a shabad', () => {
    mockShabadInMultiView = true;
    render(<Actions />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove from Multi View' }));
    expect(mockRemoveShabad).toHaveBeenCalled();
    expect(mockDispatch).not.toHaveBeenCalledWith(CLOSE);
  });

  it('closes the dialog when adding a Sundar Gutka bani', () => {
    mockPathname = '/sundar-gutka/2';
    mockBani.baaniId = 2;
    render(<Actions />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to Multi View' }));
    expect(mockBani.toggleMultiView).toHaveBeenCalled();
    expect(mockDispatch).toHaveBeenCalledWith(CLOSE);
  });
});

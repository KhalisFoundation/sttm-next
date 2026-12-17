// Sangat Sync: joining a desktop on the same Wi-Fi by its local name.
import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import syncReducer from '@/features/sync/syncSlice';
import { NAME_FINGERPRINT } from '@/util/local-network';
import Sync from '../index';

jest.mock('@khalisfoundation/sikhi-ui', () => ({
  PrimaryButton: ({ children, onClick, type, disabled }: any) => (
    <button type={type ?? 'button'} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
  Box: ({ children }: any) => <div>{children}</div>,
  Icon: () => null,
  OtpInput: ({ value, onChange, 'aria-label': label }: any) => (
    <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
  ),
  useIsMobile: () => false,
}));

// The WebRTC connection itself; everything else (the URL, the address) is real.
const mockConnectDirect = jest.fn();
jest.mock('@/util/local-network', () => ({
  ...jest.requireActual('@/util/local-network'),
  connectDirect: (...args: unknown[]) => mockConnectDirect(...args),
}));

// The viewer reads `data` as an object, as the real one does.
jest.mock('../Viewer', () => ({
  __esModule: true,
  default: ({ data }: { data: Record<string, unknown> }) => (
    <div data-testid="viewer">{Object.keys(data).join(',')}</div>
  ),
}));

jest.mock('@/components/BaaniPageLayout', () => ({
  __esModule: true,
  default: ({ children }: any) => <div>{children}</div>,
}));

jest.mock('@/components/SyncConnectLayout', () => ({
  SyncConnectLayout: ({ children }: any) => <div>{children}</div>,
}));

jest.mock('@/components/SyncCodeInput', () => ({
  SyncCodeInput: ({ value, onChange }: any) => (
    <input aria-label="Sync code" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

jest.mock('@/util/analytics', () => ({
  clickEvent: jest.fn(),
  errorEvent: jest.fn(),
  ACTIONS: {},
}));

jest.mock('@/util', () => ({
  saveToLocalStorage: jest.fn(),
  getStringFromLocalStorage: () => '',
}));

jest.mock('../../../constants', () => ({
  TEXTS: {
    SYNC_ERROR: 'Could not connect',
    SYNC_DISCONNECT: 'Disconnect?',
    SYNC_TITLE: 'Sangat Sync',
    SYNC_SUBTITLE: '',
    SYNC_DESCRIPTION: '',
  },
  LOCAL_STORAGE_KEY_FOR_SYNC_CODE: 'syncCode',
  SYNC_TYPES: { SHABAD: 'shabad', BANI: 'bani', CEREMONY: 'ceremony' },
}));

jest.mock('../../../features/actions', () => ({
  setFullScreenMode: (value: boolean) => ({ type: 'SET_FULLSCREEN_MODE', payload: value }),
}));

jest.mock('@/routes', () => ({ ROUTES: { SYNC: '/sync' } }));


const fakeChannel = () => ({ on: jest.fn(), send: jest.fn(), close: jest.fn() });

const renderSync = () => {
  const store = configureStore({
    reducer: { sync: syncReducer, fullScreenMode: (state: boolean = false) => state },
  });
  return render(
    <Provider store={store}>
      <Sync />
    </Provider>,
  );
};

describe('Sangat Sync: joining by local name', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/sync');
    mockConnectDirect.mockReset();
  });

  it("connects straight to the desktop with that name, and keeps it in the URL", async () => {
    mockConnectDirect.mockResolvedValue(fakeChannel());
    renderSync();

    fireEvent.click(screen.getByText('Same Wi-Fi as the desktop? Use its local name'));
    fireEvent.change(screen.getByLabelText("Desktop's local name"), { target: { value: 'K7P2' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect' })));

    expect(mockConnectDirect).toHaveBeenCalledWith({
      host: 'sttm-k7p2.local',
      port: 4000,
      fingerprint: NAME_FINGERPRINT,
      byName: true,
    });
    expect(window.location.hash).toBe('#local=k7p2');
    expect(await screen.findByTestId('viewer')).toBeInTheDocument();
  });

  it("says so when the desktop can't be reached", async () => {
    mockConnectDirect.mockRejectedValue(new Error('The desktop did not answer'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    renderSync();

    fireEvent.click(screen.getByText('Same Wi-Fi as the desktop? Use its local name'));
    fireEvent.change(screen.getByLabelText("Desktop's local name"), { target: { value: 'k7p2' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect' })));

    expect(await screen.findByText('Could not connect')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId('viewer')).not.toBeInTheDocument());
  });
});

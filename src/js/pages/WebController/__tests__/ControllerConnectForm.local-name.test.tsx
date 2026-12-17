// Bani Controller: connecting to a desktop on the same Wi-Fi by its local name.
import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ControllerConnectForm from '../ControllerConnectForm';

jest.mock('@khalisfoundation/sikhi-ui', () => ({
  Box: ({ children }: any) => <div>{children}</div>,
  Icon: () => null,
  OtpInput: ({ value, onChange, 'aria-label': label }: any) => (
    <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
  ),
  PrimaryButton: ({ children, onClick, type, disabled }: any) => (
    <button type={type ?? 'button'} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
  useIsMobile: () => false,
}));

jest.mock('@/components/SyncConnectLayout', () => ({
  __esModule: true,
  SyncConnectLayout: ({ children }: any) => <div>{children}</div>,
}));

jest.mock('../../../util/analytics', () => ({ clickEvent: jest.fn(), ACTIONS: {} }));

describe('Bani Controller: connecting by local name', () => {
  beforeEach(() => window.history.replaceState(null, '', '/control'));

  it('asks for the local PIN after the name, and connects to the local session', () => {
    const onSubmit = jest.fn();
    render(<ControllerConnectForm namespaceString="" onCodeChange={jest.fn()} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByText('Same Wi-Fi as the desktop? Use its local name'));
    fireEvent.change(screen.getByLabelText("Desktop's local name"), { target: { value: 'K7P2' } });
    fireEvent.click(screen.getByText('Next'));

    // The name goes in the URL, where the connection reads it.
    expect(window.location.hash).toBe('#local=k7p2');
    expect(screen.getByText("Enter the desktop's local network PIN")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Controller PIN'), { target: { value: '1234' } });
    fireEvent.click(screen.getByText('Connect'));
    expect(onSubmit).toHaveBeenCalledWith('LOCAL', '1234', expect.anything());
  });

  it("won't go on until the name has four letters or digits", () => {
    render(<ControllerConnectForm namespaceString="" onCodeChange={jest.fn()} onSubmit={jest.fn()} />);
    fireEvent.click(screen.getByText('Same Wi-Fi as the desktop? Use its local name'));
    fireEvent.change(screen.getByLabelText("Desktop's local name"), { target: { value: 'k7p' } });
    expect(screen.getByText('Next')).toBeDisabled();
  });

  it('can go back to the online sync code', () => {
    render(<ControllerConnectForm namespaceString="" onCodeChange={jest.fn()} onSubmit={jest.fn()} />);
    fireEvent.click(screen.getByText('Same Wi-Fi as the desktop? Use its local name'));
    fireEvent.click(screen.getByText('Use the sync code instead'));
    expect(screen.queryByLabelText("Desktop's local name")).not.toBeInTheDocument();
  });
});

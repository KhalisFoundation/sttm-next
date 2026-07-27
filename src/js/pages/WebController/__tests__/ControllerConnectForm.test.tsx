import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ControllerConnectForm from '../ControllerConnectForm';

jest.mock('@sikhi-ui/core', () => ({
  Box: ({ children, className }: any) => (
    <div data-testid="box" className={className}>
      {children}
    </div>
  ),
  Icon: ({ name }: any) => <span data-testid="icon" data-name={name} />,
  OtpInput: ({ value, onChange, className, length, groups, type }: any) => (
    <input
      data-testid="otp-input"
      data-length={length ?? (groups ? groups.reduce((a: number, b: number) => a + b, 0) : '')}
      data-type={type}
      className={className}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
  PrimaryButton: ({ children, onClick, type, disabled, className, ...rest }: any) => (
    <button
      data-testid="primary-btn"
      type={type ?? 'button'}
      disabled={disabled}
      onClick={onClick}
      className={className}
      {...rest}
    >
      {children}
    </button>
  ),
  useIsMobile: () => mockUseIsMobile(),
}));

const mockUseIsMobile = jest.fn(() => false);

jest.mock('@/components/SyncConnectLayout', () => ({
  __esModule: true,
  SyncConnectLayout: ({ children }: any) => <div data-testid="layout">{children}</div>,
}));

jest.mock('../../../util/analytics', () => ({
  clickEvent: jest.fn(),
  trackFlowStep: jest.fn(),
  ACTIONS: {
    CONTROLLER_CODE_SUBMITTED: 'CONTROLLER_CODE_SUBMITTED',
    CONTROLLER_CONNECT_ATTEMPT: 'CONTROLLER_CONNECT_ATTEMPT',
    CONTROLLER_BACK_CLICKED: 'CONTROLLER_BACK_CLICKED',
    CONTROLLER_INSTRUCTIONS_CLICKED: 'CONTROLLER_INSTRUCTIONS_CLICKED',
  },
}));

const baseProps = {
  namespaceString: '',
  onCodeChange: jest.fn(),
  onSubmit: jest.fn(),
};

const findSubmitBtn = () =>
  screen.getAllByTestId('primary-btn').find((b) => (b as HTMLButtonElement).type === 'submit')!;

describe('ControllerConnectForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseIsMobile.mockReturnValue(false);
  });

  it('starts on the code step with a disabled submit until 6 chars are entered', () => {
    render(<ControllerConnectForm {...baseProps} />);
    const otp = screen.getByTestId('otp-input') as HTMLInputElement;
    expect(otp).toHaveAttribute('data-length', '6');
    expect(findSubmitBtn()).toBeDisabled();
    expect(findSubmitBtn()).toHaveTextContent('Next');
  });

  it('enables Next once a 6-char code is entered and uppercases it', () => {
    render(<ControllerConnectForm {...baseProps} />);
    fireEvent.change(screen.getByTestId('otp-input'), { target: { value: 'ab12c3' } });
    expect(baseProps.onCodeChange).toHaveBeenLastCalledWith('AB12C3');
    expect(findSubmitBtn()).not.toBeDisabled();
  });

  it('clicking Next advances to the PIN step (numeric, length 4)', () => {
    render(<ControllerConnectForm {...baseProps} />);
    fireEvent.change(screen.getByTestId('otp-input'), { target: { value: 'ABC123' } });
    fireEvent.click(findSubmitBtn());
    const pinInput = screen.getByTestId('otp-input');
    expect(pinInput).toHaveAttribute('data-length', '4');
    expect(pinInput).toHaveAttribute('data-type', 'numeric');
    expect(findSubmitBtn()).toHaveTextContent('Connect');
    expect(findSubmitBtn()).toBeDisabled();
  });

  it('PIN step Connect calls onSubmit with formatted code and pin', () => {
    const onSubmit = jest.fn();
    render(<ControllerConnectForm {...baseProps} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByTestId('otp-input'), { target: { value: 'ABC123' } });
    fireEvent.click(findSubmitBtn());
    fireEvent.change(screen.getByTestId('otp-input'), { target: { value: '4321' } });
    fireEvent.click(findSubmitBtn());
    expect(onSubmit).toHaveBeenCalledWith('ABC-123', '4321', expect.anything());
  });

  it('back button on the PIN step returns to the code step', () => {
    render(<ControllerConnectForm {...baseProps} />);
    fireEvent.change(screen.getByTestId('otp-input'), { target: { value: 'ABCDEF' } });
    fireEvent.click(findSubmitBtn());
    // back button is the first non-submit primary-btn that isn't the instruction link
    const backBtn = screen
      .getAllByTestId('primary-btn')
      .find((b) => (b as HTMLButtonElement).getAttribute('aria-label') === 'Back')!;
    fireEvent.click(backBtn);
    expect(findSubmitBtn()).toHaveTextContent('Next');
  });

  it('renders error message when provided', () => {
    render(<ControllerConnectForm {...baseProps} errorMessage="Bad code" />);
    expect(screen.getByText('Bad code')).toBeInTheDocument();
  });

  it('applies error-input class when codeError is true', () => {
    render(<ControllerConnectForm {...baseProps} codeError />);
    expect(screen.getByTestId('otp-input').className).toMatch(/error-input/);
  });

  it('hydrates the code from namespaceString prop (strips dash, uppercases)', () => {
    render(<ControllerConnectForm {...baseProps} namespaceString="abc-123" />);
    expect((screen.getByTestId('otp-input') as HTMLInputElement).value).toBe('ABC123');
  });

  it('opens the support page in a new tab when the instructions link is clicked', () => {
    const openSpy = jest.spyOn(window, 'open').mockReturnValue(null);
    render(<ControllerConnectForm {...baseProps} />);
    const links = screen.getAllByTestId('primary-btn').filter((b) =>
      b.textContent?.includes('step by step Instructions')
    );
    expect(links).toHaveLength(1);
    fireEvent.click(links[0]);
    expect(openSpy).toHaveBeenCalledWith(
      'https://support.khalisfoundation.org/support/solutions',
      '_blank'
    );
  });

  it('renders both steps on a mobile viewport (sm OTP, sm icons)', () => {
    mockUseIsMobile.mockReturnValue(true);
    render(<ControllerConnectForm {...baseProps} />);
    fireEvent.change(screen.getByTestId('otp-input'), { target: { value: 'ABCDEF' } });
    fireEvent.click(findSubmitBtn());
    expect(findSubmitBtn()).toHaveTextContent('Connect');
  });

  it('submitting with a too-short code is a no-op (early return)', () => {
    const { container } = render(<ControllerConnectForm {...baseProps} />);
    fireEvent.change(screen.getByTestId('otp-input'), { target: { value: 'ABC' } });
    fireEvent.submit(container.querySelector('form')!);
    expect(findSubmitBtn()).toHaveTextContent('Next');
  });

  it('submitting on the PIN step with an incomplete PIN is a no-op (early return)', () => {
    const { container } = render(<ControllerConnectForm {...baseProps} />);
    fireEvent.change(screen.getByTestId('otp-input'), { target: { value: 'ABCDEF' } });
    fireEvent.click(findSubmitBtn());
    fireEvent.change(screen.getByTestId('otp-input'), { target: { value: '12' } });
    fireEvent.submit(container.querySelector('form')!);
    expect(baseProps.onSubmit).not.toHaveBeenCalled();
  });

  it('applies error-input class on the PIN input when pinError is true', () => {
    render(<ControllerConnectForm {...baseProps} pinError />);
    fireEvent.change(screen.getByTestId('otp-input'), { target: { value: 'ABCDEF' } });
    fireEvent.click(findSubmitBtn());
    expect(screen.getByTestId('otp-input').className).toMatch(/error-input/);
  });
});

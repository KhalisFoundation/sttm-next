import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { CeremonyPicker } from '../ceremony-picker';

jest.mock('../use-ceremonies', () => ({
  useCeremonies: jest.fn(),
}));

jest.mock('@/util/analytics', () => ({
  clickEvent: jest.fn(),
  ACTIONS: {
    CONTROLLER_CEREMONY_SELECTED: 'controller_ceremony_selected',
    CONTROLLER_RAAGMALA_TOGGLED: 'controller_raagmala_toggled',
  },
}));

const { useCeremonies } = jest.requireMock('../use-ceremonies');
const { clickEvent } = jest.requireMock('@/util/analytics');

const ALL_CEREMONIES = [
  { ID: 1, token: 'anandkaraj', gurmukhi: 'AnMd kwrj', gurmukhiUni: 'ਅਨੰਦ ਕਾਰਜ', transliteration: 'Anand Karaj' },
  { ID: 2, token: 'someother', gurmukhi: 'A', gurmukhiUni: 'A', transliteration: 'a' },
  { ID: 3, token: 'anand', gurmukhi: 'AnMd swihbu', gurmukhiUni: 'ਅਨੰਦ ਸਾਹਿਬੁ', transliteration: 'Anand Sahib' },
  { ID: 4, token: 'unused', gurmukhi: 'B', gurmukhiUni: 'B', transliteration: 'b' },
  { ID: 5, token: 'akbhog', gurmukhi: 'AKMf pwT swihb Bog', gurmukhiUni: 'ਅਖੰਡ ਪਾਠ ਸਾਹਿਬ ਭੋਗ', transliteration: 'Akhand Path Bhog' },
  { ID: 6, token: 'akbhog-noraagmala', gurmukhi: 'X', gurmukhiUni: 'X', transliteration: 'x' },
];

describe('CeremonyPicker', () => {
  beforeEach(() => {
    useCeremonies.mockReset();
    clickEvent.mockClear();
  });

  it('renders a skeleton while loading', () => {
    useCeremonies.mockReturnValue({ ceremonies: null, isLoading: true });
    const { container } = render(
      <CeremonyPicker socket={null} controllerPin={1234} />
    );
    expect(container.querySelector('.bani-list__item--skeleton')).toBeInTheDocument();
    expect(container.querySelector('.spinner')).not.toBeInTheDocument();
  });

  it('renders only the visible IDs (1, 3, 5)', () => {
    useCeremonies.mockReturnValue({ ceremonies: ALL_CEREMONIES, isLoading: false });
    render(<CeremonyPicker socket={null} controllerPin={1234} />);
    expect(screen.getByText('ਅਨੰਦ ਕਾਰਜ')).toBeInTheDocument();
    expect(screen.getByText('ਅਨੰਦ ਸਾਹਿਬੁ')).toBeInTheDocument();
    expect(screen.getByText('ਅਖੰਡ ਪਾਠ ਸਾਹਿਬ ਭੋਗ')).toBeInTheDocument();
    // hidden
    expect(screen.queryByText('ਜਾਪੁ ਸਾਹਿਬੁ')).not.toBeInTheDocument();
    expect(screen.queryByText('B')).not.toBeInTheDocument();
    expect(screen.queryByText('X')).not.toBeInTheDocument();
  });

  it('renders nothing visible when the API returned an empty list', () => {
    useCeremonies.mockReturnValue({ ceremonies: [], isLoading: false });
    const { container } = render(
      <CeremonyPicker socket={null} controllerPin={1234} />
    );
    expect(container.querySelectorAll('.bani-list__item')).toHaveLength(0);
  });

  it('falls back to an empty list when ceremonies is null after loading', () => {
    useCeremonies.mockReturnValue({ ceremonies: null, isLoading: false });
    const { container } = render(
      <CeremonyPicker socket={null} controllerPin={1234} />
    );
    expect(container.querySelectorAll('.bani-list__item')).toHaveLength(0);
  });

  it('emits ceremony payload and calls onCeremonySelect on row click', () => {
    useCeremonies.mockReturnValue({ ceremonies: ALL_CEREMONIES, isLoading: false });
    const emit = jest.fn();
    const onCeremonySelect = jest.fn();
    render(
      <CeremonyPicker
        socket={{ emit }}
        controllerPin={4321}
        onCeremonySelect={onCeremonySelect}
      />
    );
    fireEvent.click(screen.getByText('ਅਨੰਦ ਕਾਰਜ'));
    expect(emit).toHaveBeenCalledWith('data', {
      host: 'sttm-web',
      type: 'ceremony',
      ceremonyId: 1,
      pin: 4321,
    });
    expect(onCeremonySelect).toHaveBeenCalledWith(1);
  });

  it('clicking Akhand Path Bhog emits ceremonyId: 5', () => {
    useCeremonies.mockReturnValue({ ceremonies: ALL_CEREMONIES, isLoading: false });
    const emit = jest.fn();
    render(<CeremonyPicker socket={{ emit }} controllerPin={1} />);
    fireEvent.click(screen.getByText('ਅਖੰਡ ਪਾਠ ਸਾਹਿਬ ਭੋਗ'));
    expect(emit).toHaveBeenCalledWith(
      'data',
      expect.objectContaining({ type: 'ceremony', ceremonyId: 5 })
    );
  });

  it('does not throw when the socket is null on click', () => {
    useCeremonies.mockReturnValue({ ceremonies: ALL_CEREMONIES, isLoading: false });
    const onCeremonySelect = jest.fn();
    render(
      <CeremonyPicker
        socket={null}
        controllerPin={1}
        onCeremonySelect={onCeremonySelect}
      />
    );
    expect(() => fireEvent.click(screen.getByText('ਅਨੰਦ ਸਾਹਿਬੁ'))).not.toThrow();
    expect(onCeremonySelect).toHaveBeenCalledWith(3);
  });

  it('emits CONTROLLER_CEREMONY_SELECTED with the resolved ceremony id', () => {
    useCeremonies.mockReturnValue({ ceremonies: ALL_CEREMONIES, isLoading: false });
    render(<CeremonyPicker socket={null} controllerPin={1} />);
    fireEvent.click(screen.getByText('ਅਨੰਦ ਸਾਹਿਬੁ'));
    expect(clickEvent).toHaveBeenCalledWith({
      action: 'controller_ceremony_selected',
      label: '3',
    });
  });

  it('logs the swapped id (6) when raagmala is toggled off before clicking Akhand Path Bhog', () => {
    useCeremonies.mockReturnValue({ ceremonies: ALL_CEREMONIES, isLoading: false });
    render(<CeremonyPicker socket={null} controllerPin={1} />);
    fireEvent.click(screen.getByRole('button', { pressed: true }));
    expect(clickEvent).toHaveBeenCalledWith({
      action: 'controller_raagmala_toggled',
      label: 'off',
    });
    clickEvent.mockClear();
    fireEvent.click(screen.getByText('ਅਖੰਡ ਪਾਠ ਸਾਹਿਬ ਭੋਗ'));
    expect(clickEvent).toHaveBeenCalledWith({
      action: 'controller_ceremony_selected',
      label: '6',
    });
  });
});

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ControllerPane from '../ControllerPane';
import { type GurbaniVerse } from '@khalisfoundation/sikhi-ui';

jest.mock('../PresenterPreview', () => {
  const Mock = ({ verse, announcement, fontSizes }: any) => (
    <div
      data-testid="presenter-preview"
      data-announcement={announcement ?? ''}
      data-gurbani-size={fontSizes?.gurbani ?? ''}
    >
      {verse && <span data-testid={`verse-${verse.verseId}`}>{verse.gurmukhi}</span>}
    </div>
  );
  Mock.displayName = 'MockPresenterPreview';
  return { __esModule: true, default: Mock };
});

jest.mock('@khalisfoundation/sikhi-ui', () => ({
  Icon: ({ name, className }: any) => (
    <span data-testid="icon" data-name={name} className={className} />
  ),
  PrimaryButton: ({ children, onClick, ...rest }: any) => (
    <button data-testid="cog-btn" onClick={onClick} {...rest}>
      {children}
    </button>
  ),
  Tooltip: ({ children, content }: any) => (
    <div data-testid="tooltip">
      {children}
      <div data-testid="tooltip-content">{content}</div>
    </div>
  ),
}));

jest.mock('@/components/ShabadControls', () => {
  const Mock = (props: any) => (
    <div
      data-testid="shabad-controls"
      data-is-bani={props.isBaniController ? 'true' : 'false'}
    />
  );
  Mock.displayName = 'MockShabadControls';
  return { __esModule: true, default: Mock };
});

const VERSES = ([
  { verseId: 100, gurmukhi: 'A' },
  { verseId: 101, gurmukhi: 'B' },
  { verseId: 102, gurmukhi: 'C' },
] as unknown as GurbaniVerse[]);

describe('ControllerPane', () => {
  it('renders the highlighted verse only', () => {
    render(
      <ControllerPane
        shabadData={{ verses: VERSES, highlight: 101 }}
        desktopSettings={null}
        updateSettings={() => {}}
        shabadControlsProps={{}}
      />
    );
    expect(screen.queryByTestId('verse-100')).not.toBeInTheDocument();
    expect(screen.getByTestId('verse-101')).toBeInTheDocument();
    expect(screen.queryByTestId('verse-102')).not.toBeInTheDocument();
  });

  it('falls back to the first verse when no highlight matches', () => {
    render(
      <ControllerPane
        shabadData={{ verses: VERSES, highlight: 999 }}
        desktopSettings={null}
        updateSettings={() => {}}
        shabadControlsProps={{}}
      />
    );
    expect(screen.getByTestId('verse-100')).toBeInTheDocument();
  });

  it('previews no verse when shabadData is null', () => {
    render(
      <ControllerPane
        shabadData={null}
        desktopSettings={null}
        updateSettings={() => {}}
        shabadControlsProps={{}}
      />
    );
    expect(screen.getByTestId('presenter-preview')).toBeEmptyDOMElement();
  });

  it('passes the announcement and the desktop font sizes to the preview', () => {
    render(
      <ControllerPane
        shabadData={{ verses: VERSES, highlight: 100 }}
        desktopSettings={{ fontSizes: { gurbani: 11 } }}
        updateSettings={() => {}}
        shabadControlsProps={{}}
        activeAnnouncement="Langar is ready"
      />
    );
    const preview = screen.getByTestId('presenter-preview');
    expect(preview).toHaveAttribute('data-announcement', 'Langar is ready');
    expect(preview).toHaveAttribute('data-gurbani-size', '11');
  });

  it('renders ShabadControls inside the cog tooltip with isBaniController', () => {
    render(
      <ControllerPane
        shabadData={{ verses: VERSES, highlight: 100 }}
        desktopSettings={{ darkMode: true }}
        updateSettings={() => {}}
        shabadControlsProps={{}}
      />
    );
    const controls = screen.getByTestId('shabad-controls');
    expect(controls).toHaveAttribute('data-is-bani', 'true');
  });

  it('uses the cog icon and applies the compactIcon size override', () => {
    const { rerender } = render(
      <ControllerPane
        shabadData={{ verses: VERSES, highlight: 100 }}
        desktopSettings={null}
        updateSettings={() => {}}
        shabadControlsProps={{}}
      />
    );
    expect(screen.getByTestId('icon')).toHaveAttribute('data-name', 'cog-four-solid');
    expect(screen.getByTestId('icon').className).toMatch(/sui-icon--md/);

    rerender(
      <ControllerPane
        shabadData={{ verses: VERSES, highlight: 100 }}
        desktopSettings={null}
        updateSettings={() => {}}
        shabadControlsProps={{}}
        compactIcon
      />
    );
    expect(screen.getByTestId('icon').className).toMatch(/sui-icon--base/);
  });

  it('hides and shows the viewer with its toggle, keeping the preview loaded', () => {
    const Pane = () => {
      const [hidden, setHidden] = React.useState(false);
      return (
        <ControllerPane
          shabadData={{ verses: VERSES, highlight: 101 }}
          desktopSettings={null}
          updateSettings={() => {}}
          shabadControlsProps={{}}
          viewerHidden={hidden}
          onToggleViewer={() => setHidden((value) => !value)}
        />
      );
    };
    const { container } = render(<Pane />);

    fireEvent.click(screen.getByRole('button', { name: 'Hide viewer' }));

    const show = screen.getByRole('button', { name: 'Show viewer' });
    expect(show).toHaveTextContent('Show viewer');
    expect(show).toHaveAttribute('aria-expanded', 'false');
    expect(container.firstChild).toHaveClass('controller-pane--viewer-hidden');
    // Still loaded, so showing it again needs no reload.
    expect(screen.getByTestId('verse-101')).toBeInTheDocument();
    // The settings cog stays reachable with the viewer hidden.
    expect(screen.getByRole('button', { name: 'Open shabad controls' })).toBeInTheDocument();

    fireEvent.click(show);

    expect(screen.getByRole('button', { name: 'Hide viewer' })).toHaveAttribute('aria-expanded', 'true');
    expect(container.firstChild).not.toHaveClass('controller-pane--viewer-hidden');
  });

  it('has no viewer toggle where the viewer cannot be hidden', () => {
    render(
      <ControllerPane
        shabadData={{ verses: VERSES, highlight: 100 }}
        desktopSettings={null}
        updateSettings={() => {}}
        shabadControlsProps={{}}
      />
    );
    expect(screen.queryByRole('button', { name: /viewer/ })).not.toBeInTheDocument();
  });

  it('applies an extra className to the wrapper', () => {
    const { container } = render(
      <ControllerPane
        shabadData={{ verses: VERSES, highlight: 100 }}
        desktopSettings={null}
        updateSettings={() => {}}
        shabadControlsProps={{}}
        className="custom-pane"
      />
    );
    expect(container.firstChild).toHaveClass('controller-pane');
    expect(container.firstChild).toHaveClass('custom-pane');
  });
});

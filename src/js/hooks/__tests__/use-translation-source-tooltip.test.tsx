import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import { TranslationSourceTooltip } from '@/components/Baani/TranslationSourceTooltip';
import { useTranslationSourceTooltip } from '../use-translation-source-tooltip';

// Translation blocks as the stylesheet leaves them: the writer and full
// source name on custom properties, and (stubbed, since jsdom lays nothing
// out) one line of text running from x=100 to x=300 at y=50..70, 20px type,
// in a block whose right edge is at x=600.
const label = (writer: string, name: string) => ({
  ['--translation-source-writer' as string]: `'${writer}'`,
  ['--translation-source-name' as string]: `'${name}'`,
  fontSize: '20px',
});

const Harness: React.FC = () => {
  const { tooltip, handlers } = useTranslationSourceTooltip();
  return (
    <div data-testid="container" {...handlers}>
      <blockquote
        className="sui-gurbani-translation prof sahib singh short"
        style={label('Prof Sahib Singh', 'Prof Sahib Singh - Short')}
      >
        O man, contemplate thou the True Name.
      </blockquote>
      <blockquote
        className="sui-gurbani-translation manmohan singh"
        style={label('Dr. Manmohan Singh', 'Dr. Manmohan Singh')}
      >
        The writer alone says it all.
      </blockquote>
      <blockquote className="sui-gurbani-translation english" style={{ fontSize: '20px' }}>
        No label on this one.
      </blockquote>
      <TranslationSourceTooltip tooltip={tooltip} />
    </div>
  );
};

const lastLine = { left: 100, right: 300, top: 50, bottom: 70, width: 200, height: 20 } as DOMRect;
let blockRight = 600;

// The estimate for "— Prof Sahib Singh" at 20px:
// 20 × 0.7 × (0.6 + 2 × 0.6 + 16 × 0.6) = 159.6px.
const LABEL_WIDTH = 159.6;

describe('useTranslationSourceTooltip', () => {
  beforeEach(() => {
    blockRight = 600;
    // jsdom has no canvas to measure with, so the hook falls back to its
    // estimate of the label's width.
    HTMLCanvasElement.prototype.getContext = jest.fn(() => null);
    // jsdom has no layout: every block's contents are "one line" as above…
    Range.prototype.getClientRects = jest.fn(() => [lastLine] as unknown as DOMRectList);
    jest
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(() => ({ left: 100, right: blockRight, top: 50, bottom: 70 }) as DOMRect);
    // …and no custom-property computation for inline styles, so read them back.
    const realGetComputedStyle = window.getComputedStyle;
    jest.spyOn(window, 'getComputedStyle').mockImplementation((el: Element) => {
      const style = realGetComputedStyle(el);
      const inline = (el as HTMLElement).style;
      return {
        ...style,
        fontSize: inline.fontSize || style.fontSize,
        getPropertyValue: (name: string) =>
          name.startsWith('--translation-source-')
            ? inline.getPropertyValue(name)
            : style.getPropertyValue(name),
      } as CSSStyleDeclaration;
    });
  });
  afterEach(() => jest.restoreAllMocks());

  const labelled = () => screen.getByText(/O man/);
  const move = (el: Element, clientX: number, clientY: number) =>
    fireEvent.pointerMove(el, { clientX, clientY });

  it('names the version while the pointer is on the writer label after the last line', () => {
    render(<Harness />);
    // The label runs from x=300 to 300 + LABEL_WIDTH, level with y=50..70.
    move(labelled(), 450, 60);
    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent('Prof Sahib Singh - Short');
    // Centred on the label's box and sat on its top edge.
    expect(parseFloat(tip.style.left)).toBeCloseTo(300 + LABEL_WIDTH / 2);
    expect(tip.style.top).toBe('50px');
  });

  it('finds the label on a line of its own when it does not fit after the text', () => {
    blockRight = 400;
    render(<Harness />);
    move(labelled(), 320, 60);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    // Wrapped: from the line's start, one line below the last line of text.
    move(labelled(), 150, 80);
    const tip = screen.getByRole('tooltip');
    expect(parseFloat(tip.style.left)).toBeCloseTo(100 + LABEL_WIDTH / 2);
    expect(tip.style.top).toBe('70px');
  });

  it('shows nothing when the writer label already names the source', () => {
    render(<Harness />);
    move(screen.getByText(/The writer alone/), 320, 60);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('shows nothing over the text itself, or past the label', () => {
    render(<Harness />);
    move(labelled(), 200, 60);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    move(labelled(), 470, 60);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    // Level matters too: below the last line is not the label.
    move(labelled(), 320, 90);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('ignores a block the stylesheet gave no source name', () => {
    render(<Harness />);
    move(screen.getByText(/No label/), 320, 60);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('goes when the pointer moves off the label, leaves the container, or the page scrolls', () => {
    render(<Harness />);
    move(labelled(), 320, 60);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    move(labelled(), 200, 60);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    move(labelled(), 320, 60);
    fireEvent.pointerLeave(screen.getByTestId('container'));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    move(labelled(), 320, 60);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});

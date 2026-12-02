import { useCallback, useEffect, useState } from 'react';

// With several sources of one language on, every translation ends in its
// writer's name — "— Prof Sahib Singh" — drawn by the stylesheet as the
// block's `::after` (see _translation-sources.scss). Where the writer alone
// doesn't say which version it is (Prof Sahib Singh's full, short and Pad
// Arth), this is the tooltip that names the source in full while the pointer
// rests on the label.
//
// Being a pseudo-element the label has no DOM node to hover, so the hover is
// worked out from the pointer instead: the label sits right after the block's
// last line of text, or at the start of a line of its own when it doesn't fit
// there. Both names come from the same stylesheet, which sets
// `--translation-source-writer` and `--translation-source-name` on the block —
// one table of sources, in one place.

// The blocks that carry a label: a translation, a steek's inner text div (its
// blockquote wraps the text in a div, and the label sits on that), and
// reading mode's per-source paragraphs.
const LABELLED_BLOCKS =
  '.sui-gurbani-translation, .sui-gurbani-steek > div, ' +
  '.sui-reading-mode-baani-translation, .sui-reading-mode-baani-steek';

// Without a canvas to measure the label with (tests), its width is estimated
// from the stylesheet's sizes: the label's size against the block's text,
// and a generous average character width in the label's own em.
const LABEL_FONT_SCALE = 0.7;
const LABEL_CHAR_EMS = 0.6;
// The gap before the label and its "— ", in the label's own em.
const LABEL_LEAD_EMS = 0.6 + 2 * LABEL_CHAR_EMS;

let measuringContext: CanvasRenderingContext2D | null | undefined;

// The label's width: its text measured in the font the stylesheet gave the
// `::after`, plus the gap before it.
function labelWidth(block: HTMLElement, writer: string): number {
  const label = getComputedStyle(block, '::after');
  if (measuringContext === undefined) {
    measuringContext = document.createElement('canvas').getContext('2d');
  }
  if (measuringContext && label.font) {
    measuringContext.font = label.font;
    return measuringContext.measureText(`— ${writer}`).width + (parseFloat(label.marginLeft) || 0);
  }
  const em = parseFloat(getComputedStyle(block).fontSize) || 16;
  return em * LABEL_FONT_SCALE * (LABEL_LEAD_EMS + writer.length * LABEL_CHAR_EMS);
}

export interface SourceTooltip {
  name: string;
  /** Viewport x of the label's midpoint. */
  x: number;
  /** Viewport y of the label's top edge. */
  y: number;
}

// A custom property the stylesheet set on this block, unquoted; null when
// it isn't set (a single source on, or a block outside the gate).
function cssText(block: HTMLElement, property: string): string | null {
  const raw = getComputedStyle(block).getPropertyValue(property).trim();
  if (!raw) return null;
  return raw.replace(/^['"]|['"]$/g, '').trim() || null;
}

// The tooltip text for this block: its full source name, when that says more
// than the writer's name the label already shows; otherwise null.
function tooltipName(block: HTMLElement): string | null {
  const name = cssText(block, '--translation-source-name');
  const writer = cssText(block, '--translation-source-writer');
  return name && writer && name !== writer ? name : null;
}

// The box the label occupies: after the last line of text, or at the start
// of the next line when it is too long to fit beside it. Null for a block
// with no laid-out text.
function labelBox(block: HTMLElement, writer: string): DOMRect | null {
  const range = document.createRange();
  range.selectNodeContents(block);
  const rects = Array.from(range.getClientRects());
  const last = rects[rects.length - 1];
  if (!last) return null;
  const width = labelWidth(block, writer);
  if (last.right + width <= block.getBoundingClientRect().right) {
    return new DOMRect(last.right, last.top, width, last.height);
  }
  const lineStart = Math.min(...rects.map((rect) => rect.left));
  return new DOMRect(lineStart, last.bottom, width, last.height);
}

const within = (box: DOMRect, x: number, y: number) =>
  x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

/**
 * Tracks the pointer over the verse container and reports the source
 * tooltip to show, if any. Spread `handlers` on the container; render
 * `tooltip` with TranslationSourceTooltip.
 */
export function useTranslationSourceTooltip() {
  const [tooltip, setTooltip] = useState<SourceTooltip | null>(null);

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLElement>) => {
    const block = (event.target as Element | null)?.closest?.(LABELLED_BLOCKS) as HTMLElement | null;
    const name = block ? tooltipName(block) : null;
    const writer = block && name ? cssText(block, '--translation-source-writer') : null;
    const box = block && writer ? labelBox(block, writer) : null;
    if (!box || !within(box, event.clientX, event.clientY)) {
      setTooltip((current) => (current === null ? current : null));
      return;
    }
    setTooltip((current) =>
      current && current.name === name && current.x === box.left + box.width / 2 && current.y === box.top
        ? current
        : { name: name!, x: box.left + box.width / 2, y: box.top },
    );
  }, []);

  const onPointerLeave = useCallback(() => setTooltip(null), []);

  // The pointer stays put while the page scrolls under it; the label does
  // not, so the tooltip goes rather than floating where the label was.
  useEffect(() => {
    if (!tooltip) return undefined;
    const hide = () => setTooltip(null);
    window.addEventListener('scroll', hide, { capture: true, passive: true });
    return () => window.removeEventListener('scroll', hide, { capture: true });
  }, [tooltip]);

  return { tooltip, handlers: { onPointerMove, onPointerLeave } };
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { TermExplanationDialog } from '@/components/TermAnnotations/TermExplanationDialog';

import {
  fetchShabadAnnotations,
  type AnnotatedTerm,
  type ShabadAnnotations,
} from '@/util/annotate-api';
import { annotationIndex, normalizeEnglish, placeOccurrences } from '@/util/term-annotations';

// Term Annotations on the shabad page: underlines the phrases the Khalis AI
// backend annotated in Prof Sahib Singh's English, and opens a popover with
// the explanation when one is clicked.
//
// The translations are rendered by sikhi-ui's GurbaniVerseList as plain text,
// so the underlines are drawn with the CSS Custom Highlight API: ranges over
// the existing text nodes, styled by ::highlight(khalis-term) in
// _term-annotations.scss. React's DOM is never changed, so copying, text
// selection and re-renders behave exactly as without it. A browser without
// the API simply shows no underlines.

const HIGHLIGHT_NAME = 'khalis-term';

// The blocks a translation is rendered in: one per verse and source, and
// reading mode's per-verse spans.
const TRANSLATION_BLOCKS = '.sui-gurbani-translation, .sui-gurbani-reading-translation';

const TERM_ANNOTATIONS_ENABLED = process.env.NEXT_PUBLIC_TERM_ANNOTATIONS === 'true';

interface PlacedRange {
  range: Range;
  termId: string;
}

interface OpenTerm {
  termId: string;
  rect: DOMRect;
}

function highlightsSupported(): boolean {
  return typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';
}

// The text of a block as one string, with where each text node starts in it.
function blockText(block: Element): { text: string; nodes: { node: Text; start: number }[] } {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const nodes: { node: Text; start: number }[] = [];
  let text = '';
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    nodes.push({ node: node as Text, start: text.length });
    text += node.nodeValue ?? '';
  }
  return { text, nodes };
}

// The text node and offset at a position in blockText's string. An end
// position lands at the end of the node before rather than the start of the
// next one.
function boundary(nodes: { node: Text; start: number }[], position: number, isEnd: boolean) {
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    const { node, start } = nodes[i];
    if (isEnd ? start < position : start <= position) {
      return { node, offset: Math.min(position - start, node.length) };
    }
  }
  return undefined;
}

function rangesIn(root: Element, annotations: ShabadAnnotations): PlacedRange[] {
  const index = annotationIndex(annotations);
  if (index.size === 0) return [];
  const placed: PlacedRange[] = [];
  root.querySelectorAll(TRANSLATION_BLOCKS).forEach((block) => {
    const { text, nodes } = blockText(block);
    const occurrences = index.get(normalizeEnglish(text));
    if (!occurrences) return;
    for (const occurrence of placeOccurrences(text, occurrences)) {
      const start = boundary(nodes, occurrence.start, false);
      const end = boundary(nodes, occurrence.end, true);
      if (!start || !end) continue;
      const range = document.createRange();
      range.setStart(start.node, start.offset);
      range.setEnd(end.node, end.offset);
      placed.push({ range, termId: occurrence.termId });
    }
  });
  return placed;
}

function hitAt(ranges: PlacedRange[], x: number, y: number): PlacedRange | undefined {
  return ranges.find(({ range }) =>
    Array.from(range.getClientRects()).some(
      (rect) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom,
    ),
  );
}

function TermPopover({
  open,
  term,
  onClose,
  onLearnMore,
}: {
  open: OpenTerm;
  term: AnnotatedTerm;
  onClose: () => void;
  onLearnMore: (term: AnnotatedTerm) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);

  // Below the phrase, or above it when there's no room, kept on screen.
  useEffect(() => {
    const popover = ref.current;
    if (!popover) return;
    const { width, height } = popover.getBoundingClientRect();
    const margin = 12;
    const left = Math.max(margin, Math.min(open.rect.left, window.innerWidth - width - margin));
    const below = open.rect.bottom + 8;
    const top = below + height + margin > window.innerHeight ? Math.max(margin, open.rect.top - height - 8) : below;
    setPosition({ left, top });
  }, [open]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('scroll', onClose, { passive: true, capture: true });
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('scroll', onClose, { capture: true });
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={term.label}
      className="term-annotation-popover"
      style={position ? { left: position.left, top: position.top } : { left: -9999, top: -9999 }}
    >
      <strong className="term-annotation-popover__label">{term.label}</strong>
      <p className="term-annotation-popover__explanation">{term.explanation}</p>
      {term.basis === 'inferred' && <p className="term-annotation-popover__ai-note">Generated by AI</p>}
      <button type="button" className="term-annotation-popover__learn-more" onClick={() => onLearnMore(term)}>
        Learn more
      </button>
    </div>,
    document.body,
  );
}

/**
 * Underlines the annotated phrases inside `rootRef` and returns the popover
 * and "Learn more" dialog, to render anywhere. Does nothing unless `enabled`
 * and the browser supports CSS highlights.
 */
export function useTermAnnotations(
  shabadId: number | string | undefined,
  rootRef: React.RefObject<HTMLElement | null>,
  enabled: boolean,
): React.ReactNode {
  const [annotations, setAnnotations] = useState<ShabadAnnotations | null>(null);
  const [open, setOpen] = useState<OpenTerm | null>(null);
  // The term whose full explanation ("Learn more") is showing.
  const [detail, setDetail] = useState<AnnotatedTerm | null>(null);
  const rangesRef = useRef<PlacedRange[]>([]);
  const active = enabled && TERM_ANNOTATIONS_ENABLED && shabadId != null && shabadId !== '';

  useEffect(() => {
    setAnnotations(null);
    setOpen(null);
    setDetail(null);
    if (!active || !highlightsSupported()) return;
    const controller = new AbortController();
    fetchShabadAnnotations(shabadId as number | string, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setAnnotations(result);
      })
      .catch(() => {
        // No underlines; the shabad reads as it would without them.
      });
    return () => controller.abort();
  }, [active, shabadId]);

  // Place the underlines, and place them again whenever the translations
  // re-render (a setting changed, the AI translations arrived).
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !annotations || !highlightsSupported()) return;
    let frame = 0;
    const place = () => {
      frame = 0;
      rangesRef.current = rangesIn(root, annotations);
      CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(...rangesRef.current.map(({ range }) => range)));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    place();
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      CSS.highlights.delete(HIGHLIGHT_NAME);
      rangesRef.current = [];
    };
  }, [annotations, rootRef]);

  // A click on an underline opens its popover, and is kept from the verse's
  // own click handling. A click that ends a text selection is left alone.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !annotations) return;
    const onClick = (event: MouseEvent) => {
      if (!window.getSelection()?.isCollapsed) return;
      const hit = hitAt(rangesRef.current, event.clientX, event.clientY);
      if (!hit || !annotations.terms[hit.termId]) return;
      event.preventDefault();
      event.stopPropagation();
      const rects = Array.from(hit.range.getClientRects());
      const rect = rects.find((r) => event.clientY >= r.top && event.clientY <= r.bottom) ?? hit.range.getBoundingClientRect();
      setOpen({ termId: hit.termId, rect });
    };
    let frame = 0;
    const onMove = (event: MouseEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        root.style.cursor = hitAt(rangesRef.current, event.clientX, event.clientY) ? 'pointer' : '';
      });
    };
    root.addEventListener('click', onClick, true);
    root.addEventListener('mousemove', onMove);
    return () => {
      root.removeEventListener('click', onClick, true);
      root.removeEventListener('mousemove', onMove);
      if (frame) cancelAnimationFrame(frame);
      root.style.cursor = '';
    };
  }, [annotations, rootRef]);

  const close = useCallback(() => setOpen(null), []);
  const learnMore = useCallback((term: AnnotatedTerm) => {
    setOpen(null);
    setDetail(term);
  }, []);
  const closeDetail = useCallback(() => setDetail(null), []);

  const term = open ? annotations?.terms[open.termId] : undefined;
  if (!annotations) return null;
  return (
    <>
      {open && term && <TermPopover open={open} term={term} onClose={close} onLearnMore={learnMore} />}
      <TermExplanationDialog term={detail} onClose={closeDetail} />
    </>
  );
}

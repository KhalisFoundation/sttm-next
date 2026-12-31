import React from 'react';

/**
 * Inline markdown in model-written text — `**bold**`, `*italic*`,
 * `***both***` — rendered as elements.
 *
 * Inline only, by design: the explain/chat responses come back as structured
 * JSON (summary, verses, key takeaways…), so headings, lists and paragraph
 * breaks are already expressed by the schema and never need parsing. That
 * leaves four delimiters, which is why this is a regex rather than a markdown
 * package — and it returns React nodes rather than an HTML string, so text
 * from the model can never reach `dangerouslySetInnerHTML`.
 */

// A run of text between two markers: no whitespace just inside them (the usual
// markdown rule) and no marker characters within. That rule is what keeps
// `2 * 3` and a lone `*` as plain text. Written without lookbehind so it runs
// on Safari/iOS before 16.4.
const RUN = '(?:[^\\s*](?:[^*]*[^\\s*])?)';

// Longest delimiter first — `***x***` has to be tried before `**x**`, which has
// to be tried before `*x*`. The one capture group is what keeps the delimiters
// in `String.split`'s output, so a single pass yields text and matches in order.
const INLINE = new RegExp(`(\\*\\*\\*${RUN}\\*\\*\\*|\\*\\*${RUN}\\*\\*|\\*${RUN}\\*)`, 'g');

/**
 * Splits `text` into React nodes with the emphasis applied. Anything that
 * isn't a well-formed pair of markers — an unclosed `**`, a stray `*` — is
 * left exactly as it was written.
 */
export const inlineMarkdown = (text: string): React.ReactNode[] =>
  text
    .split(INLINE)
    .filter(Boolean)
    .map((part, index) => {
      if (part.startsWith('***')) {
        return (
          <strong key={index}>
            <em>{part.slice(3, -3)}</em>
          </strong>
        );
      }
      if (part.startsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
      if (part.startsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>;
      return part;
    });


/**
 * The paragraphs of a Markdown field that carries several — the explain
 * endpoint's `teaching` and passage explanations. A blank line is the only
 * break honoured (single newlines are soft wraps, as in Markdown); each
 * paragraph still wants `inlineMarkdown` for its emphasis.
 */
export const markdownParagraphs = (text: string): string[] =>
  text
    .split(/\n[ \t]*\n/u)
    .map((paragraph) => paragraph.replace(/\s*\n\s*/gu, ' ').trim())
    .filter(Boolean);

'use client';

import React from 'react';
import { UnicodeText } from '@khalisfoundation/sikhi-ui';

import type { ExplainPracticeKind, ShabadExplanation } from '@/util/explain-api';
import { inlineMarkdown, markdownParagraphs } from '@/util/inline-markdown';

// Anchors for the table of contents — one per section, plus one per passage
// under the walkthrough.
const SECTION_IDS = {
  teaching: 'teaching',
  progression: 'how-it-unfolds',
  passages: 'passage-by-passage',
  keyTerms: 'key-terms',
  living: 'living-this-teaching',
  interpretations: 'other-readings',
  oneThought: 'one-thought',
} as const;

const passageId = (index: number) => `passage-${index + 1}`;

export const SECTION_TITLES = {
  teaching: 'The teaching',
  progression: 'How the shabad unfolds',
  passages: 'Passage by passage',
  keyTerms: 'Key terms',
  living: 'Living this teaching',
  interpretations: 'Other readings',
  oneThought: 'One thought to carry',
} as const;

// How each kind of practice is labelled — the endpoint's kinds are already
// the reader's words, just capitalised here.
export const PRACTICE_LABELS: Record<ExplainPracticeKind, string> = {
  notice: 'Notice',
  remember: 'Remember',
  practice: 'Practice',
};

// A Markdown field of several paragraphs, each with its inline emphasis.
const Paragraphs: React.FC<{ text: string; className: string }> = ({ text, className }) => (
  <>
    {markdownParagraphs(text).map((paragraph, index) => (
      <p key={`${index}-${paragraph.slice(0, 24)}`} className={className}>
        {inlineMarkdown(paragraph)}
      </p>
    ))}
  </>
);

const Section: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({
  id,
  title,
  children,
}) => (
  <section id={id} className="shabad-explain__section" aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`} className="shabad-explain__section-title">
      {title}
    </h2>
    {children}
  </section>
);

/**
 * The table of contents at the top of the article: every non-empty section,
 * with each passage of the walkthrough listed under it (by its first line) so
 * a long shabad can be jumped into.
 */
const ExplainContents: React.FC<{ explanation: ShabadExplanation }> = ({ explanation }) => {
  const entries: { id: string; label: string; children?: { id: string; label: string }[] }[] =
    [];
  if (explanation.teaching) {
    entries.push({ id: SECTION_IDS.teaching, label: SECTION_TITLES.teaching });
  }
  if (explanation.progression.length) {
    entries.push({ id: SECTION_IDS.progression, label: SECTION_TITLES.progression });
  }
  if (explanation.passages.length) {
    entries.push({
      id: SECTION_IDS.passages,
      label: SECTION_TITLES.passages,
      children: explanation.passages.map((passage, index) => ({
        id: passageId(index),
        label: passage.gurmukhi[0] ?? `Passage ${index + 1}`,
      })),
    });
  }
  if (explanation.key_terms.length) {
    entries.push({ id: SECTION_IDS.keyTerms, label: SECTION_TITLES.keyTerms });
  }
  if (explanation.living_this_teaching.length) {
    entries.push({ id: SECTION_IDS.living, label: SECTION_TITLES.living });
  }
  if (explanation.other_interpretations) {
    entries.push({ id: SECTION_IDS.interpretations, label: SECTION_TITLES.interpretations });
  }
  if (explanation.one_thought) {
    entries.push({ id: SECTION_IDS.oneThought, label: SECTION_TITLES.oneThought });
  }
  if (!entries.length) return null;

  return (
    <nav className="shabad-explain__contents" aria-labelledby="shabad-explain-contents-title">
      <h2 id="shabad-explain-contents-title" className="shabad-explain__contents-title">
        Contents
      </h2>
      <ol className="shabad-explain__contents-list">
        {entries.map((entry) => (
          <li key={entry.id} className="shabad-explain__contents-item">
            <a href={`#${entry.id}`} className="shabad-explain__contents-link">
              {entry.label}
            </a>
            {entry.children && (
              <ol className="shabad-explain__contents-list shabad-explain__contents-list--verses">
                {entry.children.map((child) => (
                  <li key={child.id} className="shabad-explain__contents-item">
                    <a
                      href={`#${child.id}`}
                      className="shabad-explain__contents-link shabad-explain__contents-link--verse"
                    >
                      {child.label}
                    </a>
                  </li>
                ))}
              </ol>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
};

/**
 * A Shabad explanation laid out as an article — a table of contents, then the
 * teaching, how it unfolds, the passage-by-passage walkthrough, key terms,
 * ways to live it, other published readings, and a closing thought — each an
 * anchored section. This is the body of the /explain/<shabadId> page; the chat
 * shows only the opening paragraph (see ShabadExplainPreview) and links here.
 */
export const ShabadExplain: React.FC<{ explanation: ShabadExplanation }> = ({ explanation }) => (
  <article className="shabad-explain">
    <ExplainContents explanation={explanation} />

    {explanation.teaching && (
      <Section id={SECTION_IDS.teaching} title={SECTION_TITLES.teaching}>
        <Paragraphs text={explanation.teaching} className="shabad-explain__teaching" />
      </Section>
    )}

    {explanation.progression.length > 0 && (
      <Section id={SECTION_IDS.progression} title={SECTION_TITLES.progression}>
        <ol className="shabad-explain__progression">
          {explanation.progression.map((step, index) => (
            <li key={`${step.heading}-${index}`} className="shabad-explain__progression-step">
              <h3 className="shabad-explain__progression-heading">{step.heading}</h3>
              <p className="shabad-explain__progression-text">{step.text}</p>
            </li>
          ))}
        </ol>
      </Section>
    )}

    {explanation.passages.length > 0 && (
      <Section id={SECTION_IDS.passages} title={SECTION_TITLES.passages}>
        <div className="shabad-explain__verses">
          {explanation.passages.map((passage, index) => (
            <div key={passageId(index)} id={passageId(index)} className="shabad-explain__verse">
              {passage.gurmukhi.map((line, lineIndex) => (
                <p key={`${line}-${lineIndex}`} className="shabad-explain__verse-gurmukhi">
                  <UnicodeText>{line}</UnicodeText>
                </p>
              ))}
              <Paragraphs
                text={passage.explanation}
                className="shabad-explain__verse-explanation"
              />
            </div>
          ))}
        </div>
      </Section>
    )}

    {explanation.key_terms.length > 0 && (
      <Section id={SECTION_IDS.keyTerms} title={SECTION_TITLES.keyTerms}>
        <dl className="shabad-explain__terms">
          {explanation.key_terms.map((entry, index) => (
            <div key={`${entry.term}-${index}`} className="shabad-explain__term">
              <dt className="shabad-explain__term-name">{entry.term}</dt>
              <dd className="shabad-explain__term-meaning">{entry.meaning}</dd>
            </div>
          ))}
        </dl>
      </Section>
    )}

    {explanation.living_this_teaching.length > 0 && (
      <Section id={SECTION_IDS.living} title={SECTION_TITLES.living}>
        <ul className="shabad-explain__practices">
          {explanation.living_this_teaching.map((practice, index) => (
            <li key={`${practice.kind}-${index}`} className="shabad-explain__practice">
              <span
                className={`shabad-explain__practice-kind shabad-explain__practice-kind--${practice.kind}`}
              >
                {PRACTICE_LABELS[practice.kind]}
              </span>
              <p className="shabad-explain__practice-text">{practice.text}</p>
            </li>
          ))}
        </ul>
      </Section>
    )}

    {explanation.other_interpretations && (
      <Section id={SECTION_IDS.interpretations} title={SECTION_TITLES.interpretations}>
        <p className="shabad-explain__note">
          Where other teekas read the shabad differently from Prof. Sahib Singh, whose teeka this
          explanation follows.
        </p>
        <Paragraphs
          text={explanation.other_interpretations}
          className="shabad-explain__readings"
        />
      </Section>
    )}

    {explanation.one_thought && (
      <Section id={SECTION_IDS.oneThought} title={SECTION_TITLES.oneThought}>
        <blockquote className="shabad-explain__thought">{explanation.one_thought}</blockquote>
      </Section>
    )}
  </article>
);

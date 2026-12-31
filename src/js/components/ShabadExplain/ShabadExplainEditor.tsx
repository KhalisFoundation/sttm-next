'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cn, UnicodeText } from '@khalisfoundation/sikhi-ui';

import { diffWords } from '@/components/DiffInput/utils/diffWords';
import type { ShabadExplanation } from '@/util/explain-api';
import { PRACTICE_LABELS, SECTION_TITLES } from './ShabadExplain';

// A copy of `items` with the one at `index` patched.
function replaceAt<T>(items: T[], index: number, patch: Partial<T>): T[] {
  return items.map((item, i) => (i === index ? { ...item, ...patch } : item));
}

/**
 * A textarea that grows with its text, so an edited paragraph reads in place
 * rather than in a scrolling box. Once edited and left, it shows what changed
 * against the served text instead — words added in green, removed ones struck
 * through in red — with the same word diff and styles as the shabad review's
 * translation edits (DiffInput). Focusing or clicking the diff edits again.
 *
 * The diff is built as elements rather than DiffInput's innerHTML, so the
 * text can't be read as markup.
 */
const EditableText: React.FC<{
  label: string;
  /** The text as served, to diff against. */
  original: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}> = ({ label, original, value, onChange, className }) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState(false);
  const showDiff = !editing && value !== original;
  const diff = useMemo(
    // Empty words come from doubled spaces or a cleared field; they would
    // only show as blank highlights.
    () => (showDiff ? diffWords(original, value).filter((part) => part.value !== '') : []),
    [showDiff, original, value],
  );

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value, showDiff]);

  // Back from the diff, the textarea takes the focus the diff had.
  useEffect(() => {
    if (editing) ref.current?.focus();
  }, [editing]);

  if (showDiff) {
    return (
      <div
        className={cn(
          'shabad-explain-editor__field',
          'shabad-explain-editor__field--diff',
          className,
        )}
        role="button"
        tabIndex={0}
        aria-label={`Edit ${label}`}
        onFocus={() => setEditing(true)}
        onClick={() => setEditing(true)}
      >
        {diff.map((part, index) => (
          <React.Fragment key={index}>
            {index > 0 && ' '}
            {part.type === 'same' ? (
              part.value
            ) : (
              <span className={part.type === 'added' ? 'new-word' : 'deleted-word'}>
                {part.value}
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
    );
  }

  return (
    <textarea
      ref={ref}
      className={cn('shabad-explain-editor__field', className)}
      aria-label={label}
      rows={1}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onFocus={() => setEditing(true)}
      onBlur={() => setEditing(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') ref.current?.blur();
      }}
    />
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="shabad-explain-editor__section">
    <h2 className="shabad-explain__section-title">{title}</h2>
    {children}
  </section>
);

interface ShabadExplainEditorProps {
  /** The explanation as it was served — decides which fields are shown, so
   *  one cleared while editing stays on screen. */
  original: ShabadExplanation;
  explanation: ShabadExplanation;
  onChange: (explanation: ShabadExplanation) => void;
}

/**
 * The explanation laid out as the article is, with every piece of prose open
 * for editing — the left side of "Suggest improvements". The Gurbani lines,
 * the practice kinds and each reading's source stay as they are: those are
 * not the explanation's words to change. Markdown fields (the teaching and
 * each passage's explanation) are edited as their Markdown.
 */
export const ShabadExplainEditor: React.FC<ShabadExplainEditorProps> = ({
  original,
  explanation,
  onChange,
}) => {
  const set = (patch: Partial<ShabadExplanation>) => onChange({ ...explanation, ...patch });

  return (
    <div className="shabad-explain-editor">
      {original.teaching && (
        <Section title={SECTION_TITLES.teaching}>
          <EditableText
            label={SECTION_TITLES.teaching}
            original={original.teaching}
            value={explanation.teaching}
            onChange={(teaching) => set({ teaching })}
          />
        </Section>
      )}

      {explanation.progression.length > 0 && (
        <Section title={SECTION_TITLES.progression}>
          <ol className="shabad-explain-editor__list">
            {explanation.progression.map((step, index) => (
              <li key={index} className="shabad-explain-editor__item">
                <EditableText
                  label={`Stage ${index + 1} heading`}
                  className="shabad-explain-editor__field--heading"
                  original={original.progression[index].heading}
                  value={step.heading}
                  onChange={(heading) =>
                    set({ progression: replaceAt(explanation.progression, index, { heading }) })
                  }
                />
                <EditableText
                  label={`Stage ${index + 1} text`}
                  original={original.progression[index].text}
                  value={step.text}
                  onChange={(text) =>
                    set({ progression: replaceAt(explanation.progression, index, { text }) })
                  }
                />
              </li>
            ))}
          </ol>
        </Section>
      )}

      {explanation.passages.length > 0 && (
        <Section title={SECTION_TITLES.passages}>
          <div className="shabad-explain__verses">
            {explanation.passages.map((passage, index) => (
              <div key={index} className="shabad-explain__verse">
                {passage.gurmukhi.map((line, lineIndex) => (
                  <p key={`${line}-${lineIndex}`} className="shabad-explain__verse-gurmukhi">
                    <UnicodeText>{line}</UnicodeText>
                  </p>
                ))}
                <EditableText
                  label={`Passage ${index + 1} explanation`}
                  original={original.passages[index].explanation}
                  value={passage.explanation}
                  onChange={(text) =>
                    set({
                      passages: replaceAt(explanation.passages, index, { explanation: text }),
                    })
                  }
                />
              </div>
            ))}
          </div>
        </Section>
      )}

      {explanation.key_terms.length > 0 && (
        <Section title={SECTION_TITLES.keyTerms}>
          <div className="shabad-explain-editor__list">
            {explanation.key_terms.map((entry, index) => (
              <div key={index} className="shabad-explain-editor__term">
                <EditableText
                  label={`Key term ${index + 1}`}
                  className="shabad-explain-editor__field--heading"
                  original={original.key_terms[index].term}
                  value={entry.term}
                  onChange={(term) =>
                    set({ key_terms: replaceAt(explanation.key_terms, index, { term }) })
                  }
                />
                <EditableText
                  label={`Key term ${index + 1} meaning`}
                  original={original.key_terms[index].meaning}
                  value={entry.meaning}
                  onChange={(meaning) =>
                    set({ key_terms: replaceAt(explanation.key_terms, index, { meaning }) })
                  }
                />
              </div>
            ))}
          </div>
        </Section>
      )}

      {explanation.living_this_teaching.length > 0 && (
        <Section title={SECTION_TITLES.living}>
          <ul className="shabad-explain-editor__list">
            {explanation.living_this_teaching.map((practice, index) => (
              <li key={index} className="shabad-explain__practice">
                <span
                  className={`shabad-explain__practice-kind shabad-explain__practice-kind--${practice.kind}`}
                >
                  {PRACTICE_LABELS[practice.kind]}
                </span>
                <EditableText
                  label={`${PRACTICE_LABELS[practice.kind]} ${index + 1}`}
                  original={original.living_this_teaching[index].text}
                  value={practice.text}
                  onChange={(text) =>
                    set({
                      living_this_teaching: replaceAt(explanation.living_this_teaching, index, {
                        text,
                      }),
                    })
                  }
                />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {original.other_interpretations && (
        <Section title={SECTION_TITLES.interpretations}>
          <EditableText
            label={SECTION_TITLES.interpretations}
            original={original.other_interpretations}
            value={explanation.other_interpretations}
            onChange={(other_interpretations) => set({ other_interpretations })}
          />
        </Section>
      )}

      {original.one_thought && (
        <Section title={SECTION_TITLES.oneThought}>
          <EditableText
            label={SECTION_TITLES.oneThought}
            original={original.one_thought}
            value={explanation.one_thought}
            onChange={(one_thought) => set({ one_thought })}
          />
        </Section>
      )}
    </div>
  );
};

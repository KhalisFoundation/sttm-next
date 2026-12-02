'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Checkbox, Toggle, Badge, Icon, FatehTabs, FatehTabList, FatehTab, FatehTabPanel, ButtonCard } from '@khalisfoundation/sikhi-ui';

import { useShabadContext } from '@/hooks';
import type { AiSources } from '@/hooks/use-shabad-context';
import {
  setTranslationLanguages,
  setSteekLanguages,
  setEnglishTranslationLanguages,
  setHindiTranslationLanguages,
  setTransliterationLanguages,
  toggleMahaanKoshTooltip,
} from '@/features/actions';
import { selectItemInArray } from '@/util';
import { hasTranslationSource, getAiSourceField } from '@/util/api/shabad';
import {
  TRANSLITERATION_LANGUAGES,
  STEEK_LANGUAGES,
  ENGLISH_TRANSLATION_LANGUAGES,
  HINDI_TRANSLATION_LANGUAGES,
  TEXTS,
} from '@/constants';

interface MeaningsProps {
  className?: string;
}

// Display order for the translation language tabs and the selected badges.
const TRANSLATION_ORDER = ['english', 'punjabi', 'hindi', 'spanish'];

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sourceLabel = (key: string, lang?: string) => {
  const base = (TEXTS.TRANSLATION_SOURCES as Record<string, string>)[key] ?? key;
  // BaniDB appears under both English and Punjabi — disambiguate the label.
  if (key === 'BaniDB') {
    if (lang === 'english') return `${base} (EN)`;
    if (lang === 'punjabi') return `${base} (PB)`;
  }
  return base;
};

// Selected-source badges show at most this many chips before collapsing the
// rest into a "+N" overflow chip, so the row never keeps growing wider.
const MAX_VISIBLE_BADGES = 2;

// Shorter card heading + optional tagline for the source grid — the active
// tab already establishes the language, so a BaniDB (EN)/(PB)-style
// disambiguation suffix would be redundant clutter here.
const CARD_LABEL_OVERRIDES: Record<string, { label: string; tagline: string }> = {
  'prof sahib singh': { label: 'Pad Arth', tagline: 'by Prof Sahib Singh' },
  'sahib singh english': { label: 'Prof Sahib Singh', tagline: 'Full version' },
  'prof sahib singh short': { label: 'Prof Sahib Singh', tagline: 'Shorter version' },
  'bhai veer singh pad arth': { label: 'Bhai Veer Singh', tagline: 'Word Meanings' },
};
const cardSourceLabel = (key: string): { label: string; tagline?: string } =>
  CARD_LABEL_OVERRIDES[key] ?? { label: (TEXTS.TRANSLATION_SOURCES as Record<string, string>)[key] ?? key };

// Initials shown in each source card's top-left badge. A lookup rather than
// derived from the label — e.g. "Dr. Manmohan Singh" reads as "MS" (skipping
// the honorific) while "Prof Sahib Singh" keeps its "P", so there's no single
// consistent rule to derive these from the text. The English entries must
// stay unique, so the selected cards tell apart.
const CARD_INITIALS: Record<string, string> = {
  BaniDB: 'BD',
  'sahib singh': 'PS',
  'sahib singh english': 'PS',
  'prof sahib singh short': 'PSS',
  'prof sahib singh': 'PA',
  fareedkot: 'FT',
  'manmohan singh': 'MS',
  'sant singh khalsa': 'SK',
  'sant singh': 'SS',
  'bhai veer singh': 'BVS',
  'bhai veer singh pad arth': 'BVSP',
};
const cardInitials = (key: string) => CARD_INITIALS[key] ?? key.slice(0, 2).toUpperCase();

// Quiet italic note above a source card's label when the open shabad has no
// text for that source.
const UnavailableNote = () => (
  <span className="meanings-settings__source-card-unavailable">Not available</span>
);

interface ChildGroup {
  options: string[];
  checked: string[];
  setter: (langs: string[]) => unknown;
}

// "Meanings" settings panel: translation sources (per language), transliteration
// languages, and the Mahankosh word-meaning toggle.
export const Meanings: React.FC<MeaningsProps> = ({ className }) => {
  const dispatch = useDispatch();
  const { shabadData } = useShabadContext();
  const gurbani = shabadData?.gurbani ?? [];

  const translationLanguages = useSelector((state: { translationLanguages: string[] }) => state.translationLanguages);
  const steekLanguages = useSelector((state: { steekLanguages: string[] }) => state.steekLanguages);
  const englishTranslationLanguages = useSelector((state: { englishTranslationLanguages: string[] }) => state.englishTranslationLanguages);
  const hindiTranslationLanguages = useSelector((state: { hindiTranslationLanguages: string[] }) => state.hindiTranslationLanguages);
  const transliterationLanguages = useSelector((state: { transliterationLanguages: string[] }) => state.transliterationLanguages);
  const mahaanKoshTooltip = useSelector((state: { mahaanKoshTooltip: boolean }) => state.mahaanKoshTooltip);

  // The "+N" chip lists the sources it hides while hovered, or until clicked
  // again (or outside) once clicked. It's a plain absolutely-positioned list
  // rather than a Tooltip: this panel is itself a Tooltip, and a nested
  // portal would count a click inside it as a click outside the panel.
  const [overflowHovered, setOverflowHovered] = useState(false);
  const [overflowPinned, setOverflowPinned] = useState(false);
  const overflowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!overflowPinned) return;
    const onMouseDown = (e: MouseEvent) => {
      if (!overflowRef.current?.contains(e.target as Node)) setOverflowPinned(false);
    };
    window.addEventListener('mousedown', onMouseDown);
    return () => window.removeEventListener('mousedown', onMouseDown);
  }, [overflowPinned]);

  // Per-language translation sources, keyed by the parent language value.
  // Every source is always listed; one this shabad has no text for renders
  // as a disabled "Not available" card (see isAvailable) rather than hidden,
  // so each language tab keeps the same set of cards from shabad to shabad.
  const translationChildren: Record<string, ChildGroup> = {
    punjabi: { options: STEEK_LANGUAGES, checked: steekLanguages, setter: setSteekLanguages },
    english: { options: ENGLISH_TRANSLATION_LANGUAGES, checked: englishTranslationLanguages, setter: setEnglishTranslationLanguages },
    hindi: { options: HINDI_TRANSLATION_LANGUAGES, checked: hindiTranslationLanguages, setter: setHindiTranslationLanguages },
  };

  // Whether the current shabad has any text for a source (or, with no
  // source, for a single-source language like Spanish). The Prof Sahib Singh
  // AI sources come from a separate fetch, so they're checked against what
  // that returned — and count as available until it has (or where the view
  // doesn't make it), rather than being marked unavailable by mistake.
  const isAvailable = (lang: string, source?: string) => {
    const aiField = getAiSourceField(lang, source);
    if (aiField) return shabadData?.aiSources?.[aiField as keyof AiSources] ?? true;
    return hasTranslationSource(gurbani, lang, source);
  };

  // No parent language checkbox anymore — toggling a source keeps the parent
  // language enabled iff it has at least one source selected.
  const toggleTranslationSource = (lang: string, child: ChildGroup, source: string) => {
    const next = selectItemInArray(source, child.checked) as string[];
    dispatch(child.setter(next));
    const enabled = translationLanguages.includes(lang);
    if (next.length > 0 && !enabled) {
      dispatch(setTranslationLanguages([...translationLanguages, lang]));
    } else if (next.length === 0 && enabled) {
      dispatch(setTranslationLanguages(translationLanguages.filter((l) => l !== lang)));
    }
  };

  // Sourceless languages (Spanish) toggle directly on translationLanguages.
  const toggleLanguage = (lang: string) =>
    dispatch(setTranslationLanguages(selectItemInArray(lang, translationLanguages) as string[]));

  // How many sources are showing for one language's tab — the child's
  // checked sources that this shabad has, or 1/0 for a sourceless language
  // (Spanish). Unavailable selections aren't counted: their cards render
  // unselected, and the count should match what the tab shows.
  const tabSourceCount = (lang: string) => {
    const child = translationChildren[lang];
    if (child) return child.checked.filter((source) => isAvailable(lang, source)).length;
    return translationLanguages.includes(lang) && isAvailable(lang) ? 1 : 0;
  };

  // Flat list of currently-selected translation items across every language,
  // shown as removable badges — capped at MAX_VISIBLE_BADGES (see below) so
  // the row doesn't keep widening as more sources get enabled.
  const selectedTranslations: { key: string; label: string; onRemove: () => void }[] = [];
  TRANSLATION_ORDER.filter((lang) => translationLanguages.includes(lang)).forEach((lang) => {
    const child = translationChildren[lang];
    if (child) {
      child.checked.forEach((source) => {
        selectedTranslations.push({
          key: `${lang}:${source}`,
          label: sourceLabel(source, lang),
          onRemove: () => toggleTranslationSource(lang, child, source),
        });
      });
    } else {
      selectedTranslations.push({
        key: lang,
        label: titleCase(lang),
        onRemove: () => toggleLanguage(lang),
      });
    }
  });
  const visibleBadges = selectedTranslations.slice(0, MAX_VISIBLE_BADGES);
  const hiddenBadges = selectedTranslations.slice(MAX_VISIBLE_BADGES);
  const showHiddenBadges = hiddenBadges.length > 0 && (overflowHovered || overflowPinned);

  const renderBadge = ({ key, label, onRemove }: (typeof selectedTranslations)[number]) => (
    <Badge key={key} variant="subtle" className="meanings-settings__badge">
      <span className="meanings-settings__badge-label">{label}</span>
      <button
        type="button"
        className="meanings-settings__badge-close"
        aria-label={`Remove ${label}`}
        onClick={onRemove}
      >
        <Icon name="x" size={12} />
      </button>
    </Badge>
  );

  return (
    <div className={['meanings-settings', className].filter(Boolean).join(' ')}>
      <section className="meanings-settings__group">
        <h4 className="meanings-settings__heading">Translations</h4>
        {selectedTranslations.length > 0 && (
          <div className="meanings-settings__badges">
            {visibleBadges.map(renderBadge)}
            {hiddenBadges.length > 0 && (
              <div
                ref={overflowRef}
                className="meanings-settings__overflow"
                onMouseEnter={() => setOverflowHovered(true)}
                onMouseLeave={() => setOverflowHovered(false)}
              >
                <button
                  type="button"
                  className="meanings-settings__overflow-trigger"
                  aria-expanded={showHiddenBadges}
                  aria-label={`${hiddenBadges.length} more selected`}
                  onClick={() => setOverflowPinned((pinned) => !pinned)}
                >
                  <Badge variant="subtle" className="meanings-settings__badge meanings-settings__badge--overflow">
                    +{hiddenBadges.length}
                  </Badge>
                </button>
                {showHiddenBadges && (
                  <div className="meanings-settings__overflow-list">
                    <ul className="meanings-settings__overflow-box" aria-label="More selected translations">
                      {hiddenBadges.map(({ key, label, onRemove }) => (
                        <li key={key} className="meanings-settings__overflow-item">
                          <button
                            type="button"
                            className="meanings-settings__badge-close"
                            aria-label={`Remove ${label}`}
                            onClick={onRemove}
                          >
                            <Icon name="x" size={12} />
                          </button>
                          {label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        <FatehTabs className="meanings-settings__lang-tabs">
          <FatehTabList variant="underline">
            {TRANSLATION_ORDER.map((lang) => {
              const count = tabSourceCount(lang);
              return (
                <FatehTab key={lang}>
                  {titleCase(lang)}
                  {count > 0 && <span className="meanings-settings__tab-count">{count}</span>}
                </FatehTab>
              );
            })}
          </FatehTabList>
          {TRANSLATION_ORDER.map((lang) => {
            const child = translationChildren[lang];
            return (
              <FatehTabPanel key={lang}>
                <div className="meanings-settings__source-cards">
                  {child ? (
                    child.options.map((source) => {
                      const available = isAvailable(lang, source);
                      // A stored selection the shabad can't show stays in
                      // Redux (so it comes back on the next shabad that has
                      // it) but the card reads as unselected.
                      const checked = available && child.checked.includes(source);
                      const { label, tagline } = cardSourceLabel(source);
                      return (
                        <ButtonCard
                          key={source}
                          type="button"
                          disabled={!available}
                          aria-pressed={checked}
                          // Lets _translation-sources.scss tint the initials
                          // chip with the same colour that marks this source's
                          // translations in the shabad, so the panel doubles
                          // as the legend.
                          data-language={lang}
                          data-source={source}
                          className={[
                            'meanings-settings__source-card',
                            checked && 'meanings-settings__source-card--selected',
                            !available && 'meanings-settings__source-card--unavailable',
                          ].filter(Boolean).join(' ')}
                          onClick={() => toggleTranslationSource(lang, child, source)}
                        >
                          <span className="meanings-settings__source-card-initials">{cardInitials(source)}</span>
                          <span className="meanings-settings__source-card-status" aria-hidden="true">
                            {checked && <Icon name="check" size={10} stroke="3" />}
                          </span>
                          {!available && <UnavailableNote />}
                          <span className="meanings-settings__source-card-label">{label}</span>
                          {tagline && <span className="meanings-settings__source-card-tagline">{tagline}</span>}
                        </ButtonCard>
                      );
                    })
                  ) : (() => {
                    const available = isAvailable(lang);
                    const checked = available && translationLanguages.includes(lang);
                    return (
                      <ButtonCard
                        type="button"
                        disabled={!available}
                        aria-pressed={checked}
                        className={[
                          'meanings-settings__source-card',
                          checked && 'meanings-settings__source-card--selected',
                          !available && 'meanings-settings__source-card--unavailable',
                        ].filter(Boolean).join(' ')}
                        onClick={() => toggleLanguage(lang)}
                      >
                        <span className="meanings-settings__source-card-initials">SP</span>
                        <span className="meanings-settings__source-card-status" aria-hidden="true">
                          {checked && <Icon name="check" size={10} stroke="3" />}
                        </span>
                        {!available && <UnavailableNote />}
                        <span className="meanings-settings__source-card-label">Spanish</span>
                      </ButtonCard>
                    );
                  })()}
                </div>
              </FatehTabPanel>
            );
          })}
        </FatehTabs>
      </section>

      <section className="meanings-settings__group">
        <h4 className="meanings-settings__heading">Transliterations</h4>
        <div className="meanings-settings__inline">
          {TRANSLITERATION_LANGUAGES.map((lang) => (
            <Checkbox
              key={lang}
              label={titleCase(lang)}
              size="md"
              checked={transliterationLanguages.includes(lang)}
              onChange={() =>
                dispatch(setTransliterationLanguages(selectItemInArray(lang, transliterationLanguages) as string[]))
              }
            />
          ))}
        </div>
      </section>

      <section className="meanings-settings__group meanings-settings__mahankosh">
        <h4 className="meanings-settings__heading">Other</h4>
        <Toggle
          label="Mahankosh word meaning"
          size="md"
          checked={mahaanKoshTooltip}
          onChange={() => dispatch(toggleMahaanKoshTooltip())}
        />
      </section>
    </div>
  );
};

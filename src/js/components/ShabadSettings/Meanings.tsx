'use client';

import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Checkbox, Toggle, Badge, Icon, FatehTabs, FatehTabList, FatehTab, FatehTabPanel, ButtonCard } from '@sikhi-ui/core';

import { useShabadContext } from '@/hooks';
import {
  setTranslationLanguages,
  setSteekLanguages,
  setEnglishTranslationLanguages,
  setHindiTranslationLanguages,
  setTransliterationLanguages,
  toggleMahaanKoshTooltip,
} from '@/features/actions';
import { selectItemInArray } from '@/util';
import { trackEvent, ACTIONS } from '@/util/analytics';
import { hasTranslationSource } from '@/util/api/shabad';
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

// Display order for the translation language blocks (Hindi before Spanish).
const TRANSLATION_ORDER = ['punjabi', 'english', 'hindi', 'spanish'];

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
};
const cardSourceLabel = (key: string): { label: string; tagline?: string } =>
  CARD_LABEL_OVERRIDES[key] ?? { label: (TEXTS.TRANSLATION_SOURCES as Record<string, string>)[key] ?? key };

// Two-letter initials shown in each source card's top-left badge. A lookup
// rather than derived from the label — e.g. "Dr. Manmohan Singh" reads as
// "MS" (skipping the honorific) while "Prof Sahib Singh" keeps its "P", so
// there's no single consistent rule to derive these from the text.
const CARD_INITIALS: Record<string, string> = {
  BaniDB: 'BD',
  'sahib singh': 'PS',
  'sahib singh english': 'PS',
  'prof sahib singh': 'PA',
  fareedkot: 'FT',
  'manmohan singh': 'MS',
  'sant singh khalsa': 'SK',
  'sant singh': 'SS',
};
const cardInitials = (key: string) => CARD_INITIALS[key] ?? key.slice(0, 2).toUpperCase();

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

  // English sources are filtered to those actually available for this shabad.
  const availableEnglish = ENGLISH_TRANSLATION_LANGUAGES.filter((source) =>
    hasTranslationSource(gurbani, source),
  );

  // Per-language translation sources, keyed by the parent language value.
  const translationChildren: Record<string, ChildGroup> = {
    punjabi: { options: STEEK_LANGUAGES, checked: steekLanguages, setter: setSteekLanguages },
    english: { options: availableEnglish, checked: englishTranslationLanguages, setter: setEnglishTranslationLanguages },
    hindi: { options: HINDI_TRANSLATION_LANGUAGES, checked: hindiTranslationLanguages, setter: setHindiTranslationLanguages },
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

  // How many sources are selected for one language's tab — the child's
  // checked sources, or 1/0 for a sourceless language (Spanish).
  const tabSourceCount = (lang: string) => {
    const child = translationChildren[lang];
    return child ? child.checked.length : translationLanguages.includes(lang) ? 1 : 0;
  };

  // Flat list of currently-selected translation items across every language,
  // shown as removable badges — capped at MAX_VISIBLE_BADGES (see below) so
  // the row doesn't keep widening as more sources get enabled.
  const selectedTranslations: { key: string; label: string; onRemove: () => void }[] = [];
  translationLanguages.forEach((lang) => {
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
  const overflowBadgeCount = selectedTranslations.length - visibleBadges.length;

  // Hide a language with no available sources (e.g. English when the shabad
  // has none) rather than rendering an empty tab.
  const visibleLanguages = TRANSLATION_ORDER.filter((lang) => {
    const child = translationChildren[lang];
    return !(child && child.options.length === 0);
  });

  return (
    <div className={['meanings-settings', className].filter(Boolean).join(' ')}>
      <section className="meanings-settings__group">
        <h4 className="meanings-settings__heading">Translations</h4>
        {selectedTranslations.length > 0 && (
          <div className="meanings-settings__badges">
            {visibleBadges.map(({ key, label, onRemove }) => (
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
            ))}
            {overflowBadgeCount > 0 && (
              <Badge variant="subtle" className="meanings-settings__badge meanings-settings__badge--overflow">
                +{overflowBadgeCount}
              </Badge>
            )}
          </div>
        )}
        <FatehTabs
          className="meanings-settings__lang-tabs"
          onChange={(index) =>
            trackEvent(ACTIONS.SETTINGS_CHANGED, {
              setting: 'meaning_language_view',
              value: visibleLanguages[index],
            })
          }
        >
          <FatehTabList variant="underline">
            {visibleLanguages.map((lang) => {
              const count = tabSourceCount(lang);
              return (
                <FatehTab key={lang}>
                  {titleCase(lang)}
                  {count > 0 && <span className="meanings-settings__tab-count">{count}</span>}
                </FatehTab>
              );
            })}
          </FatehTabList>
          {visibleLanguages.map((lang) => {
            const child = translationChildren[lang];
            return (
              <FatehTabPanel key={lang}>
                <div className="meanings-settings__source-cards">
                  {child ? (
                    child.options.map((source) => {
                      const checked = child.checked.includes(source);
                      const { label, tagline } = cardSourceLabel(source);
                      return (
                        <ButtonCard
                          key={source}
                          type="button"
                          aria-pressed={checked}
                          className={[
                            'meanings-settings__source-card',
                            checked && 'meanings-settings__source-card--selected',
                          ].filter(Boolean).join(' ')}
                          onClick={() => toggleTranslationSource(lang, child, source)}
                        >
                          <span className="meanings-settings__source-card-initials">{cardInitials(source)}</span>
                          <span className="meanings-settings__source-card-status" aria-hidden="true">
                            {checked && <Icon name="check" size={10} stroke="3" />}
                          </span>
                          <span className="meanings-settings__source-card-label">{label}</span>
                          {tagline && <span className="meanings-settings__source-card-tagline">{tagline}</span>}
                        </ButtonCard>
                      );
                    })
                  ) : (
                    <ButtonCard
                      type="button"
                      aria-pressed={translationLanguages.includes(lang)}
                      className={[
                        'meanings-settings__source-card',
                        translationLanguages.includes(lang) && 'meanings-settings__source-card--selected',
                      ].filter(Boolean).join(' ')}
                      onClick={() => toggleLanguage(lang)}
                    >
                      <span className="meanings-settings__source-card-initials">SP</span>
                      <span className="meanings-settings__source-card-status" aria-hidden="true">
                        {translationLanguages.includes(lang) && <Icon name="check" size={10} stroke="3" />}
                      </span>
                      <span className="meanings-settings__source-card-label">Spanish</span>
                    </ButtonCard>
                  )}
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

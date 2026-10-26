import React from 'react';
import { unicode } from 'anvaad-js';

import {
  LOCAL_STORAGE_KEY_FOR_SEARCH_SOURCE,
  LOCAL_STORAGE_KEY_FOR_SEARCH_TYPE,
  LOCAL_STORAGE_KEY_FOR_SEARCH_WRITER,
  LOCAL_STORAGE_KEY_FOR_SEARCH_RAAG,
  LOCAL_STORAGE_KEY_FOR_AUTO_DETECT_GURMUKHI,
  PLACEHOLDERS,
  DEFAULT_SEARCH_TYPE,
  DEFAULT_SEARCH_SOURCE,
  SEARCH_TYPES,
  SEARCH_TYPES_NOT_ALLOWED_KEYS,
  SOURCES_WITH_ANG,
  toSearchSource,
  toSearchType,
  DEFAULT_SEARCH_WRITER,
  DEFAULT_SEARCH_WRITERS,
  DEFAULT_SEARCH_RAAG,
  DEFAULT_SEARCH_RAAGS,
} from '@/constants';
import {
  getNumberFromLocalStorage,
  getBooleanFromLocalStorage,
  readLocalStorage,
  writeLocalStorage,
  removeLocalStorage,
  clickEvent,
  errorEvent,
  ACTIONS,
  getWriterList,
  getRaagList,
} from '@/util';
import { ROUTES } from '@/routes';
import type { AutoDetectPlaceholder } from '@/constants/placeholders';
import type { Writer, Raag } from './SearchBarGroup';

/**
 *
 *
 * @export
 * @class SearchForm
 * @augments {React.PureComponent<SearchFormProps>}
 */
interface SearchFormProps {
  // Render-prop: SearchForm exposes its form state/handlers to the child.
  // Consumers destructure subsets of SearchFormRenderProps.
  children: (renderProps: SearchFormRenderProps) => React.ReactNode;
  defaultQuery?: string;
  defaultType?: number;
  defaultSource?: string;
  defaultWriter?: number | string;
  defaultRaag?: string;
  defaultAutoDetectGurmukhi?: boolean;
  /** Fields whose change submits the form; needs `onSubmit`. */
  submitOnChangeOf?: Array<'type' | 'source' | 'query' | 'writer' | 'raag'>;
  onSubmit?: (
    state: Pick<SearchFormState, 'source' | 'type' | 'query' | 'writer'>
  ) => void;
}

interface SearchFormState {
  displayGurmukhiKeyboard: boolean;
  query: string;
  shouldSubmit: boolean;
  type: number;
  source: string;
  writer: string;
  writers: Writer[];
  raag: string;
  raags: Raag[];
  isSourceChanged: boolean;
  isWriterChanged: boolean;
  isRaagChanged: boolean;
  placeholder: string;
  isAnimatingPlaceholder: boolean;
  autoDetectGurmukhi: boolean;
}

// The object SearchForm passes to its render-prop child: the full form state
// plus derived display flags and the change/submit handlers. Aligned with
// SearchBarGroup's prop contract, which is what consumers forward these to.
export interface SearchFormRenderProps extends SearchFormState {
  isShowKeyboard: boolean;
  pattern: string;
  disabled: boolean;
  title: string;
  className: string;
  action: string;
  name: string;
  inputType: string;
  setQueryAs: (value: string) => () => void;
  setGurmukhiKeyboardVisibilityAs: (value: boolean) => () => void;
  handleSearchChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleSearchSourceChange: (e: { target: { value: string } }) => void;
  handleSearchTypeChange: (e: { currentTarget: { value: string | number } }) => void;
  handleSearchWriterChange: (e: { target: { value: string } }) => void;
  handleSearchRaagChange: (e: { target: { value: string } }) => void;
  handleSubmit: () => void;
  handleKeyDown: (e: React.KeyboardEvent) => void;
  handleReset: (e: React.SyntheticEvent) => void;
  handleAutoDetectGurmukhiToggle: () => void;
}

export default class SearchForm extends React.PureComponent<
  SearchFormProps,
  SearchFormState
> {
  static defaultProps = {
    defaultQuery: '',
    submitOnChangeOf: [],
  };

  private timer: ReturnType<typeof setTimeout> | undefined;
  private currentPlaceholderIndex = 0;
  private _mounted = false;

  state = {
    displayGurmukhiKeyboard: false,
    query: this.props.defaultQuery ?? '',
    shouldSubmit: false,
    type: toSearchType(
      this.props.defaultType ??
        getNumberFromLocalStorage(LOCAL_STORAGE_KEY_FOR_SEARCH_TYPE, DEFAULT_SEARCH_TYPE),
      DEFAULT_SEARCH_TYPE,
    ),
    source: toSearchSource(
      this.props.defaultSource || readLocalStorage(LOCAL_STORAGE_KEY_FOR_SEARCH_SOURCE),
      DEFAULT_SEARCH_SOURCE,
    ),
    writer: String(
      this.props.defaultWriter ||
        readLocalStorage(LOCAL_STORAGE_KEY_FOR_SEARCH_WRITER) ||
        DEFAULT_SEARCH_WRITER,
    ),
    writers: DEFAULT_SEARCH_WRITERS as Writer[],
    raag:
      this.props.defaultRaag ||
      readLocalStorage(LOCAL_STORAGE_KEY_FOR_SEARCH_RAAG) ||
      DEFAULT_SEARCH_RAAG,
    raags: DEFAULT_SEARCH_RAAGS as Raag[],
    isSourceChanged: false,
    isWriterChanged: false,
    isRaagChanged: false,
    placeholder: '',
    isAnimatingPlaceholder: false,
    autoDetectGurmukhi:
      this.props.defaultAutoDetectGurmukhi !== undefined
        ? this.props.defaultAutoDetectGurmukhi
        : getBooleanFromLocalStorage(
            LOCAL_STORAGE_KEY_FOR_AUTO_DETECT_GURMUKHI,
            false
          ),
  };

  animatePlaceholder = () => {
    const { type, autoDetectGurmukhi } = this.state;
    const placeholderData = PLACEHOLDERS[type];
    let placeholderArray: string[] = [];

    if (type === SEARCH_TYPES.AUTO_DETECT) {
      const autoData = placeholderData as AutoDetectPlaceholder[];
      const modeData = autoDetectGurmukhi
        ? autoData.find((item) => item.type === 'gurmukhi')
        : autoData.find((item) => item.type === 'english');
      placeholderArray = modeData
        ? modeData.placeholders
        : ['Enter your search query'];
    } else {
      const [firstElement] = placeholderData as Array<string | boolean>;
      placeholderArray = [String(firstElement)];
    }

    this.currentPlaceholderIndex = this.currentPlaceholderIndex || 0;
    const finalPlaceholder = placeholderArray[this.currentPlaceholderIndex];
    if (!finalPlaceholder) return;

    const millisecondPerLetter = 2000 / finalPlaceholder.length;
    const tick = () => {
      this.timer = setTimeout(
        () =>
          this._setState(
            ({ isAnimatingPlaceholder, placeholder }) => {
              if (!isAnimatingPlaceholder) return null;

              if (placeholder === finalPlaceholder) {
                if (
                  type === SEARCH_TYPES.AUTO_DETECT &&
                  placeholderArray.length > 1
                ) {
                  this.currentPlaceholderIndex =
                    (this.currentPlaceholderIndex + 1) %
                    placeholderArray.length;
                  return { placeholder: '', isAnimatingPlaceholder: true };
                } else {
                  return { isAnimatingPlaceholder: false };
                }
              } else if (finalPlaceholder[placeholder.length]) {
                return {
                  placeholder:
                    placeholder + finalPlaceholder[placeholder.length],
                };
              }
              return null;
            },
            () => {
              if (this.state.isAnimatingPlaceholder) {
                if (this.state.placeholder === '') {
                  setTimeout(() => this.animatePlaceholder(), 500);
                } else {
                  tick();
                }
              }
            }
          ),
        millisecondPerLetter
      );
    };

    tick();
  };

  beginPlaceholderAnimation = () => {
    if (this.state.query === '') {
      clearTimeout(this.timer);
      this._setState({ isAnimatingPlaceholder: true, placeholder: '' }, () => {
        requestAnimationFrame(this.animatePlaceholder);
      });
    }
  };

  stopPlaceholderAnimation = () =>
    new Promise<void>((resolve) =>
      this.setState({ isAnimatingPlaceholder: false }, () => {
        clearTimeout(this.timer);
        resolve();
      })
    );

  fetchWriters = () => {
    getWriterList()
      .then((writersData) => {
        this._setState({ writers: writersData as Writer[] });
      })
      .catch((err) => {
        console.error('Failed to fetch writers:', err);
        errorEvent({ action: ACTIONS.FILTER_LIST_UNAVAILABLE, label: `writers:${err.message}` });
      });
  };

  fetchRaags = () => {
    getRaagList()
      .then((raagsData) => {
        this._setState({ raags: raagsData as Raag[] });
      })
      .catch((err) => {
        console.error('Failed to fetch raags:', err);
        errorEvent({ action: ACTIONS.FILTER_LIST_UNAVAILABLE, label: `raags:${err.message}` });
      });
  };

  selectHighlight = () => {
    this._setState({
      isSourceChanged: this.state.source !== DEFAULT_SEARCH_SOURCE,
      isWriterChanged: this.state.writer !== DEFAULT_SEARCH_WRITER,
      isRaagChanged: this.state.raag !== DEFAULT_SEARCH_RAAG,
    });
  };

  // Guarded setState: no-ops once unmounted. Accepts a partial patch or a
  // functional updater returning a partial (or null to skip).
  _setState = (
    update:
      | Partial<SearchFormState>
      | ((prev: SearchFormState) => Partial<SearchFormState> | null),
    callback?: () => void
  ) => {
    if (!this._mounted) return;
    this.setState(
      update as Parameters<SearchForm['setState']>[0],
      callback
    );
  };

  componentDidMount() {
    this._mounted = true;
    this.beginPlaceholderAnimation();
    this.fetchWriters();
    this.fetchRaags();
    this.selectHighlight();
  }

  componentWillUnmount() {
    this._mounted = false;
  }

  _isShowKeyboard(type?: number) {
    const searchType = type || this.state.type;
    const { autoDetectGurmukhi } = this.state;

    return (
      searchType === SEARCH_TYPES.MAIN_LETTERS ||
      searchType === SEARCH_TYPES.GURMUKHI_WORD ||
      searchType === SEARCH_TYPES.FIRST_LETTERS ||
      searchType === SEARCH_TYPES.FIRST_LETTERS_ANYWHERE ||
      (searchType === SEARCH_TYPES.AUTO_DETECT && autoDetectGurmukhi)
    );
  }

  render() {
    const {
      state,
      setQueryAs,
      setGurmukhiKeyboardVisibilityAs,
      handleSearchChange,
      handleSearchSourceChange,
      handleSearchTypeChange,
      handleSearchWriterChange,
      handleSearchRaagChange,
      handleSubmit,
      handleKeyDown,
      handleReset,
    } = this;

    const { type, query, autoDetectGurmukhi } = this.state;
    const typeInt = Number(type);

    let useEnglish = false;
    if (typeInt === SEARCH_TYPES.AUTO_DETECT) {
      useEnglish = !autoDetectGurmukhi;
    } else {
      const [, englishFlag = false] = PLACEHOLDERS[type] as Array<
        string | boolean
      >;
      useEnglish = Boolean(englishFlag);
    }

    let className = '';
    if (typeInt === SEARCH_TYPES.AUTO_DETECT) {
      className = autoDetectGurmukhi ? 'gurbani-font' : '';
    } else {
      className = useEnglish ? '' : 'gurbani-font';
    }
    const isShowKeyboard = this._isShowKeyboard();
    const [title, pattern] =
      typeInt === SEARCH_TYPES.ROMANIZED
        ? ['Enter 4 words minimum.', '(\\w+\\W+){3,}\\w+\\W*']
        : typeInt === SEARCH_TYPES.ANG
        ? ['Enter numbers only.', '\\d+']
        : typeInt === SEARCH_TYPES.AUTO_DETECT
        ? ['Enter 1 characters minimum.', '.{1,}']
        : ['Enter 2 characters minimum.', '.{2,}'];

    const [action, name, inputType] = SearchForm.getFormDetails(typeInt);
    const disabled = !new RegExp(pattern).test(query);

    return this.props.children({
      ...state,
      isShowKeyboard,
      pattern,
      disabled,
      title,
      className,
      action,
      name,
      inputType,
      setQueryAs,
      setGurmukhiKeyboardVisibilityAs,
      handleSearchChange,
      handleSearchSourceChange,
      handleSearchTypeChange,
      handleSearchWriterChange,
      handleSearchRaagChange,
      handleSubmit,
      handleKeyDown,
      handleReset,
      handleAutoDetectGurmukhiToggle: this.handleAutoDetectGurmukhiToggle,
    });
  }
  componentDidUpdate() {
    const {
      state: { shouldSubmit, source, type, query, writer },
      props: { onSubmit },
    } = this;

    if (shouldSubmit) {
      this.setState(
        {
          shouldSubmit: false,
        },
        () => {
          this.handleSubmit();
          onSubmit?.({
            source,
            type,
            query,
            writer,
          });
        }
      );
    }
  }

  isQueryAllowed = (query: string, type = this.state.type) => {
    // Different search types have different criteria to tell
    // if it's allowed to be entered or not
    if (query) {
      switch (type) {
        case SEARCH_TYPES.MAIN_LETTERS:
        case SEARCH_TYPES.ROMANIZED_FIRST_LETTERS_ANYWHERE:
          {
            const notAllowedKeys = SEARCH_TYPES_NOT_ALLOWED_KEYS[type];
            if (notAllowedKeys.length > 0) {
              const notAllowedKeysRegex = new RegExp(notAllowedKeys.join('|'));

              // if it's not allowed key, then return false
              if (notAllowedKeysRegex.test(query)) {
                return false;
              }
            }
          }
          break;
      }
    }
    return true;
  };

  // Retuns a function
  setGurmukhiKeyboardVisibilityAs = (value: boolean) => () => {
    if (value !== this.state.displayGurmukhiKeyboard) {
      this.setState({ displayGurmukhiKeyboard: value }, () => {
        clickEvent({
          action: ACTIONS.GURMUKHI_KEYBOARD,
          label: value ? 1 : 0,
        });
      });
    }
  };

  setQueryAs = (value: string) => () => {
    return this.stopPlaceholderAnimation().then(() => {
      return this.setState(() => ({
        query: value,
        shouldSubmit:
          (this.props.submitOnChangeOf ?? []).includes('query') && value !== '',
      }));
    });
  };

  handleKeyDown = (e: React.KeyboardEvent) => {
    const { type } = this.state;
    switch (type) {
      case SEARCH_TYPES.MAIN_LETTERS:
      case SEARCH_TYPES.ROMANIZED_FIRST_LETTERS_ANYWHERE:
        {
          const notAllowedKeys = SEARCH_TYPES_NOT_ALLOWED_KEYS[type];
          if (notAllowedKeys.length > 0) {
            const isPressedKeyNotAllowed = notAllowedKeys.some(
              (key) => key === e.key
            );
            // if it's not allowed key, then return false
            if (isPressedKeyNotAllowed) {
              e.preventDefault();
              return false;
            }
          }
        }
        break;
    }

    return true;
  };
  handleSearchChange = ({ target }: React.ChangeEvent<HTMLInputElement>) => {
    const query = target.value;
    if (this.isQueryAllowed(query)) {
      const cursorStart = target.selectionStart;
      const cursorEnd = target.selectionEnd;
      this.setQueryAs(query)().then(() => {
        if (cursorStart !== null) {
          return target.setSelectionRange(cursorStart, cursorEnd);
        }
      });
    }
  };

  handleSearchSourceChange = ({
    target,
  }: { target: { value: string } }) => {
    const source = target.value;
    this.setState(
      {
        source,
        shouldSubmit:
          (this.props.submitOnChangeOf ?? []).includes('source') &&
          this.state.query !== '',
        isSourceChanged: source !== DEFAULT_SEARCH_SOURCE,
      },
      () => {
        clickEvent({ action: ACTIONS.SEARCH_SOURCE, label: this.state.source });
        clickEvent({ action: ACTIONS.FILTERS_CHANGED, label: `source:${this.state.source}` });
        writeLocalStorage(
          LOCAL_STORAGE_KEY_FOR_SEARCH_SOURCE,
          this.state.source
        );
      }
    );
  };

  handleSearchTypeChange = ({
    currentTarget: { value },
  }: { currentTarget: { value: string | number } }) => {
    const {
      type: currentSearchType,
      query,
      source,
      displayGurmukhiKeyboard,
    } = this.state;
    const newSearchType = Number(value);
    let newSourceType = source;
    const isSearchTypeToAngSearchType =
      currentSearchType !== SEARCH_TYPES.ANG &&
      newSearchType === SEARCH_TYPES.ANG;
    const isSearchTypeToMainLetterSearchType =
      currentSearchType !== SEARCH_TYPES.MAIN_LETTERS &&
      newSearchType === SEARCH_TYPES.MAIN_LETTERS;
    const isQueryToBeCleared =
      isSearchTypeToAngSearchType ||
      (isSearchTypeToMainLetterSearchType &&
        !this.isQueryAllowed(query, newSearchType));

    // We are only showing keyboard :
    // If they falls in the gurmukhi keyboard category && keyboard is already open/active.
    // If keyboard is closed already, no need to set it as active.
    const isShowKeyboard = Boolean(
      this._isShowKeyboard(newSearchType) && displayGurmukhiKeyboard,
    );

    if (isSearchTypeToAngSearchType) {
      newSourceType = Object.keys(SOURCES_WITH_ANG).includes(newSourceType)
        ? newSourceType
        : 'G';
    }

    this.stopPlaceholderAnimation().then(() =>
      this.setState(
        (prevState) => ({
          type: newSearchType,
          source: isSearchTypeToAngSearchType ? newSourceType : prevState.source,
          query: isQueryToBeCleared ? '' : prevState.query,
          shouldSubmit: isSearchTypeToAngSearchType
            ? false
            : (this.props.submitOnChangeOf ?? []).includes('type') &&
              prevState.query !== '',
          displayGurmukhiKeyboard: isShowKeyboard,
        }),
        () => {
          this.currentPlaceholderIndex = 0;

          clickEvent({ action: ACTIONS.SEARCH_TYPE, label: newSearchType });
          writeLocalStorage(
            LOCAL_STORAGE_KEY_FOR_SEARCH_TYPE,
            String(newSearchType)
          );
          writeLocalStorage(
            LOCAL_STORAGE_KEY_FOR_SEARCH_SOURCE,
            this.state.source
          );
          requestAnimationFrame(this.beginPlaceholderAnimation);
        }
      )
    );
  };

  handleSearchWriterChange = ({
    target,
  }: { target: { value: string } }) => {
    const writer = target.value;
    this.setState(
      {
        writer,
        shouldSubmit:
          (this.props.submitOnChangeOf ?? []).includes('writer') &&
          this.state.query !== '',
        isWriterChanged: writer !== DEFAULT_SEARCH_WRITER,
      },
      () => {
        clickEvent({ action: ACTIONS.SEARCH_WRITER, label: this.state.writer });
        clickEvent({ action: ACTIONS.FILTERS_CHANGED, label: `writer:${this.state.writer}` });
        writeLocalStorage(
          LOCAL_STORAGE_KEY_FOR_SEARCH_WRITER,
          String(this.state.writer)
        );
      }
    );
  };

  handleSearchRaagChange = ({
    target,
  }: { target: { value: string } }) => {
    const raag = target.value;
    this.setState(
      {
        raag,
        shouldSubmit:
          (this.props.submitOnChangeOf ?? []).includes('raag') &&
          this.state.query !== '',
        isRaagChanged: raag !== DEFAULT_SEARCH_RAAG,
      },
      () => {
        clickEvent({ action: ACTIONS.SEARCH_RAAG, label: this.state.raag });
        clickEvent({ action: ACTIONS.FILTERS_CHANGED, label: `raag:${this.state.raag}` });
        writeLocalStorage(
          LOCAL_STORAGE_KEY_FOR_SEARCH_RAAG,
          this.state.raag
        );
      }
    );
  };

  handleReset = (e: React.SyntheticEvent) => {
    e.preventDefault();
    this.setState(
      {
        type: DEFAULT_SEARCH_TYPE,
        source: DEFAULT_SEARCH_SOURCE,
        writer: DEFAULT_SEARCH_WRITER,
        raag: DEFAULT_SEARCH_RAAG,
        isSourceChanged: false,
        isWriterChanged: false,
        isRaagChanged: false,
        shouldSubmit:
          (this.props.submitOnChangeOf ?? []).includes('source') &&
          (this.props.submitOnChangeOf ?? []).includes('writer') &&
          this.state.query !== '',
      },
      () => {
        clickEvent({ action: ACTIONS.FILTERS_CLEARED, label: `type:${this.state.type},source:${this.state.source}` });
        writeLocalStorage(
          LOCAL_STORAGE_KEY_FOR_SEARCH_SOURCE,
          this.state.source
        );
        removeLocalStorage(LOCAL_STORAGE_KEY_FOR_SEARCH_WRITER);
        removeLocalStorage(LOCAL_STORAGE_KEY_FOR_SEARCH_RAAG);
      }
    );
  };

  handleSubmit = () => {
    /* Possible Validations, Analytics */
    clickEvent({
      action: ACTIONS.SEARCH_QUERY,
      label: this.state.query,
    });
  };

  handleAutoDetectGurmukhiToggle = () => {
    this.setState(
      (prevState) => ({
        autoDetectGurmukhi: !prevState.autoDetectGurmukhi,
        displayGurmukhiKeyboard: !prevState.autoDetectGurmukhi
          ? prevState.displayGurmukhiKeyboard
          : false,
        // Gurmukhi mode renders the input as Unicode, so the query may hold
        // Unicode; switching to English shows the raw value, so normalize it
        // back to the ASCII (Gurbani font) encoding.
        query: prevState.autoDetectGurmukhi
          ? unicode(prevState.query, true)
          : prevState.query,
      }),
      () => {
        this.currentPlaceholderIndex = 0;
        // Save to localStorage
        writeLocalStorage(
          LOCAL_STORAGE_KEY_FOR_AUTO_DETECT_GURMUKHI,
          this.state.autoDetectGurmukhi.toString()
        );
        if (this.state.query === '') {
          this.stopPlaceholderAnimation().then(() => {
            this.beginPlaceholderAnimation();
          });
        }
      }
    );
  };

  /**
   * Returns an array of form action, input name and input type
   * @param {number} type
   * @memberof SearchForm
   */
  static getFormDetails = (type: number) =>
    type === SEARCH_TYPES.ANG
      ? [ROUTES.ANG, 'ang', 'number']
      : [ROUTES.SEARCH, 'q', 'search'];
}

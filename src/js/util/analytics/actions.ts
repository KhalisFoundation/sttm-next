export const ACTIONS = {
  // General
  SHARE: 'share',
  LINE_SHARER: 'line-sharer',
  GENERIC_ERROR: 'generic-error',
  GURMUKHI_KEYBOARD: 'gurmukhi-keyboard',
  COPY_SHORT_URL: 'copy-short-url',
  SMART_BANNER_INSTALL: 'smart-banner-install',
  TOP_NAV_CLICKED: 'top_nav_clicked',

  // Search
  SEARCH_QUERY: 'search-query',
  SEARCH_SOURCE: 'search-source',
  SEARCH_WRITER: 'search-writer',
  SEARCH_RAAG: 'search-raag',
  SEARCH_TYPE: 'search-type',
  NO_RESULTS_FOUND: 'no-results-found',
  ANG_NOT_FOUND: 'ang-not-found',
  SEARCH_TYPE_LIST_UNAVAILABLE: 'search_type_list_unavailable',
  FILTER_LIST_UNAVAILABLE: 'filter_list_unavailable',
  FILTERS_CHANGED: 'filters_changed',
  FILTERS_CLEARED: 'filters_cleared',

  // Voice input
  VOICE_INPUT_STARTED: 'voice_input_started',
  VOICE_INPUT_SUCCEEDED: 'voice_input_succeeded',
  VOICE_INPUT_FAILED: 'voice_input_failed',

  // Navigation links
  SEHAJ_PAATH_LINK: 'sehaj-paath-link',
  RELATED_SHABAD: 'related-shabad',
  JAPJI_SAHIB_LINK: 'japji-sahib-link',
  REHRAAS_SAHIB_LINK: 'rehraas-sahib-link',
  SOHILAA_SAHIB_LINK: 'sohilaa-sahib-link',

  // Sidebar
  SIDEBAR_OPENED: 'sidebar_opened',
  SIDEBAR_CLOSED: 'sidebar_closed',
  SIDEBAR_ITEM_CLICKED: 'sidebar_item_clicked',

  // Ask Khalis AI
  ASK_TAB_SELECTED: 'ask_tab_selected',
  ASK_SUBMITTED: 'ask_submitted',
  ASK_VOICE_INPUT_STARTED: 'ask_voice_input_started',
  ASK_VOICE_INPUT_SUCCEEDED: 'ask_voice_input_succeeded',
  ASK_VOICE_INPUT_FAILED: 'ask_voice_input_failed',
  ASK_REQUEST_FAILED: 'ask_request_failed',
  ASK_CLEAR_CHAT: 'ask_clear_chat',

  // Footer
  FOOTER_LINK_CLICKED: 'footer_link_clicked',
  FOOTER_NEED_HELP: 'footer_need_help',

  // Mobile NavBar
  MOBILE_NAV_CLICKED: 'mobile_nav_clicked',

  // Baani Page
  SHOW_RESULTS_CLICKED: 'show_results_clicked',
  TEXT_SELECTION_COPY: 'text_selection_copy',
  TEXT_SELECTION_SHARE: 'text_selection_share',

  // Autocomplete
  AUTOCOMPLETE_SUGGESTION_CLICKED: 'autocomplete_suggestion_clicked',
  AUTOCOMPLETE_ADD_TO_MULTIVIEW: 'autocomplete_add_to_multiview',

  // Favourites
  FAVOURITE_ADDED: 'favourite_added',
  FAVOURITE_REMOVED: 'favourite_removed',

  // Navigation
  ANG_NAVIGATION: 'ang_navigation',
  HUKAMNAMA_DATE_CHANGED: 'hukamnama_date_changed',

  // Display
  FULLSCREEN_TOGGLED: 'fullscreen_toggled',
  SCROLL_TO_TOP: 'scroll_to_top',
  MAHANKOSH_OPENED: 'mahankosh_opened',
  SETTINGS_CHANGED: 'settings_changed',

  // Search Side Panel
  SIDE_PANEL_RESULT_CLICKED: 'side_panel_result_clicked',
  SIDE_PANEL_AI_RESULT_CLICKED: 'side_panel_ai_result_clicked',
  SIDE_PANEL_CLOSED: 'side_panel_closed',
  SIDE_PANEL_TAB_CHANGED: 'side_panel_tab_changed',

  // Shabad Navigation
  SHABAD_NAVIGATION: 'shabad_navigation',

  // Favourite Modal
  FAVOURITE_MODAL_SAVED: 'favourite_modal_saved',

  // Add to Pothi
  ADD_TO_POTHI_CLICKED: 'add_to_pothi_clicked',

  // Sidebar
  SIDEBAR_NEED_HELP: 'sidebar_need_help',
  SIDEBAR_LOGIN: 'sidebar_login',
  SIDEBAR_LOGOUT: 'sidebar_logout',

  // Header
  HEADER_SEARCH_PANEL_OPENED: 'header_search_panel_opened',

  // Shortcuts
  SHORTCUT_TRAY_LOADED: 'shortcut_tray_loaded',
  SHORTCUT_ADDED: 'shortcut_added',
  SHORTCUT_REMOVED: 'shortcut_removed',
  SHORTCUT_REORDERED: 'shortcut_reordered',
  SHORTCUT_EDIT_COMPLETED: 'shortcut_edit_completed',
  SHORTCUT_CLICKED: 'shortcut_clicked',
  SHORTCUT_ADD_MODAL_OPENED: 'shortcut_add_modal_opened',
  SHORTCUT_ADD_MODAL_OPTION_SELECTED: 'shortcut_add_modal_option_selected',
  ADD_SHABAD_MODAL_OPENED: 'add_shabad_modal_opened',
  ADD_BANI_MODAL_OPENED: 'add_bani_modal_opened',
  ADD_SHABAD_SELECTED_SHORTCUT: 'add_shabad_selected_shortcut',
  ADD_BANI_SELECTED_SHORTCUT: 'add_bani_selected_shortcut',
  SHORTCUT_SYNC_SUCCEEDED: 'shortcut_sync_succeeded',
  SHORTCUT_SYNC_FAILED: 'shortcut_sync_failed',

  // Sundar Gutka Folders
  FOLDERS_SYNC_SUCCEEDED: 'folders_sync_succeeded',
  FOLDERS_SYNC_FAILED: 'folders_sync_failed',
  FOLDERS_SYNC_MERGED_LOCAL_ONLY: 'folders_sync_merged_local_only',

  // Sangat Sync
  SYNC_CONNECT_ATTEMPT: 'sync_connect_attempt',
  SYNC_CONNECTED: 'sync_connected',
  SYNC_CONNECT_FAILED: 'sync_connect_failed',
  SYNC_RECONNECT_CLICKED: 'sync_reconnect_clicked',
  SYNC_INSTRUCTIONS_CLICKED: 'sync_instructions_clicked',
  SYNC_EXITED: 'sync_exited',
  SYNC_FULLSCREEN_TOGGLED: 'sync_fullscreen_toggled',

  // Bani Controller — connect flow
  CONTROLLER_CODE_SUBMITTED: 'controller_code_submitted',
  CONTROLLER_CONNECT_ATTEMPT: 'controller_connect_attempt',
  CONTROLLER_CONNECTED: 'controller_connected',
  CONTROLLER_CONNECT_FAILED: 'controller_connect_failed',
  CONTROLLER_BACK_CLICKED: 'controller_back_clicked',
  CONTROLLER_INSTRUCTIONS_CLICKED: 'controller_instructions_clicked',

  // Bani Controller — operator actions
  CONTROLLER_SHORTCUT_CLICKED: 'controller_shortcut_clicked',
  CONTROLLER_ADD_SHORTCUT_OPENED: 'controller_add_shortcut_opened',
  CONTROLLER_CUSTOM_SHABAD_ADDED: 'controller_custom_shabad_added',
  CONTROLLER_CUSTOM_SHABAD_REMOVED: 'controller_custom_shabad_removed',
  CONTROLLER_CUSTOM_BAANI_ADDED: 'controller_custom_baani_added',
  CONTROLLER_CUSTOM_BAANI_REMOVED: 'controller_custom_baani_removed',
  CONTROLLER_GURU_NAMES_OPENED: 'controller_guru_names_opened',
  CONTROLLER_GURU_SELECTED: 'controller_guru_selected',
  CONTROLLER_ANNOUNCEMENT_TOGGLED: 'controller_announcement_toggled',
  CONTROLLER_ANNOUNCEMENT_PRESENTED: 'controller_announcement_presented',
  CONTROLLER_HISTORY_ITEM_CLICKED: 'controller_history_item_clicked',
  CONTROLLER_BANI_SELECTED: 'controller_bani_selected',
  CONTROLLER_CEREMONY_SELECTED: 'controller_ceremony_selected',
  CONTROLLER_RAAGMALA_TOGGLED: 'controller_raagmala_toggled',
  CONTROLLER_SEARCH_RESULT_SELECTED: 'controller_search_result_selected',
  CONTROLLER_VERSE_NAV: 'controller_verse_nav',
  CONTROLLER_DRAWER_OPENED: 'controller_drawer_opened',
  CONTROLLER_SETTINGS_UPDATED: 'controller_settings_updated',

  // Auto-scroll
  AUTOSCROLL_TOGGLED: 'autoscroll_toggled',
  AUTOSCROLL_SPEED_CHANGED: 'autoscroll_speed_changed',
  AUTOSCROLL_LOOP_TOGGLED: 'autoscroll_loop_toggled',

  // Shabad audio player
  AUDIO_PLAY_TOGGLED: 'audio_play_toggled',
  AUDIO_SKIP: 'audio_skip',
  AUDIO_SEEKED: 'audio_seeked',
  AUDIO_KEYBOARD_SHORTCUT: 'audio_keyboard_shortcut',

  // Reliability / errors — fired on paths that were previously swallowed (Q2).
  // All carry typed params (reason/status/item_type), never a raw blob label.
  ANG_FETCH_FAILED: 'ang_fetch_failed',
  BANIS_FETCH_FAILED: 'banis_fetch_failed',
  FAVOURITE_ADD_FAILED: 'favourite_add_failed',
  FAVOURITE_REMOVE_FAILED: 'favourite_remove_failed',
  AI_ANSWER_UNRESOLVED: 'ai_answer_unresolved',

  // Terminal success events — the funnel-closers (Q1, Q3).
  SEARCH_RESULTS_SHOWN: 'search_results_shown',
  SEARCH_RESULT_CLICKED: 'search_result_clicked',
  AI_ANSWER_RECEIVED: 'ai_answer_received',

  // Print — fix: print was mislabeled as SHARE (label:'print').
  PRINT: 'print',

  // Shabad actions (open-ang / report a problem)
  OPEN_ANG_CLICKED: 'open_ang_clicked',
  REPORT_PROBLEM_CLICKED: 'report_problem_clicked',

  // Multi-View
  MULTIVIEW_OPENED: 'multiview_opened',
  MULTIVIEW_ITEM_ADDED: 'multiview_item_added',
  MULTIVIEW_ITEM_REMOVED: 'multiview_item_removed',
  MULTIVIEW_DISPLAYED: 'multiview_displayed',
  MULTIVIEW_CLEARED: 'multiview_cleared',
  MULTIVIEW_CLOSED: 'multiview_closed',

  // Add-to-Pothi flow terminal
  POTHI_ADD_COMPLETED: 'pothi_add_completed',
  POTHI_CREATED: 'pothi_created',
  POTHI_RENAMED: 'pothi_renamed',
  POTHI_REMOVED: 'pothi_removed',
  POTHI_SYNC_SUCCEEDED: 'pothi_sync_succeeded',
  POTHI_SYNC_FAILED: 'pothi_sync_failed',

  // Home search/ask tab switch (symmetry with ask_tab_selected)
  HOME_TAB_SELECTED: 'home_tab_selected',

  // Sundar Gutka folder CRUD (root: use-folders.ts)
  FOLDER_CREATED: 'folder_created',
  FOLDER_RENAMED: 'folder_renamed',
  FOLDER_DELETED: 'folder_deleted',
  FOLDER_BANI_ADDED: 'folder_bani_added',
  FOLDER_BANI_REMOVED: 'folder_bani_removed',
  SG_BANI_OPENED: 'sg_bani_opened',

  // Index pages (Granth / Bani / Amrit Keertan)
  INDEX_ITEM_CLICKED: 'index_item_clicked',
  INDEX_SECTION_TOGGLED: 'index_section_toggled',

  // Rehat Maryada
  REHAT_LANGUAGE_CHANGED: 'rehat_language_changed',
  REHAT_CHAPTER_TOGGLED: 'rehat_chapter_toggled',
  REHAT_EXPAND_ALL: 'rehat_expand_all',
  REHAT_COLLAPSE_ALL: 'rehat_collapse_all',

  // Chrome / account / misc
  DONATE_CLICKED: 'donate_clicked',
  KEYBOARD_SHORTCUT_USED: 'keyboard_shortcut_used',
  SMART_BANNER_DISMISSED: 'smart_banner_dismissed',
  USER_SETTINGS_SAVED: 'user_settings_saved',
  USER_SETTINGS_SAVE_FAILED: 'user_settings_save_failed',
  USER_SETTINGS_PHOTO_CHANGED: 'user_settings_photo_changed',
  PUBLIC_POTHI_SAVE_CLICKED: 'public_pothi_save_clicked',
  PUBLIC_POTHI_SAVED: 'public_pothi_saved',
  PUBLIC_POTHI_SAVE_FAILED: 'public_pothi_save_failed',
};

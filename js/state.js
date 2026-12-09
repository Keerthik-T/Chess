// ============================================================================
// SHARED APPLICATION STATE, DOM CACHE & PERSISTENCE
// ============================================================================

import { STORAGE_PREFS_KEY, STORAGE_SESSION_KEY } from './config.js';

export const state = {
  game: null,
  board: null,
  peer: null,
  connection: null,
  broadcastChan: null,
  bluetoothDevice: null,
  bluetoothCharacteristic: null,

  heartbeatInterval: null,
  connectionTimeout: null,
  connectionWatchdog: null,
  joinRetryCount: 0,
  pendingTakebackPlies: 1,

  myPeerId: null,
  targetPeerId: null,

  // Game Modes: 'online' | 'offline_local' | 'bluetooth' | 'offline_tab'
  currentMode: 'online',

  // Colors: 'w' | 'b'
  myColor: 'w',
  opponentColor: 'b',
  isHost: true,
  isConnected: false,
  isGameOver: false,

  // Offline Pass & Play
  autoFlipEnabled: true,

  // Dual Window channel id
  dualChannelId: '',

  // Chess Clocks
  timePreset: { base: 180, inc: 2 },
  whiteTime: 180,
  blackTime: 180,
  clockInterval: null,
  lastClockTick: 0,
  clockRunning: false,

  // Audio
  audioCtx: null,
  soundStyle: 'opera',
  soundVolume: 0.8,
  musicVolume: 0.4,
  isMusicPlaying: false,
  musicLoopInterval: null,
  musicMeasure: 0,

  // Visual Preferences & Custom TURN
  currentTheme: 'fontaine',
  animSpeedDuration: 230,
  showLegalDots: true,
  showCoordinates: true,
  meteredApiKey: '',

  // Interactive Board / History
  selectedSquare: null,
  reviewPly: null, // null = live position; integer = inspecting historical ply
  pendingPromotion: null,
  lastMoveSquares: { from: null, to: null },

  dom: {}
};

export function cacheDom() {
  state.dom = {
    connectionPill: document.getElementById('connectionPill'),
    connectionPillText: document.getElementById('connectionPillText'),
    bgMusicToggleBtn: document.getElementById('bgMusicToggleBtn'),
    bgMusicIcon: document.getElementById('bgMusicIcon'),
    bgMusicLabel: document.getElementById('bgMusicLabel'),
    soundSettingsBtn: document.getElementById('soundSettingsBtn'),
    helpModalBtn: document.getElementById('helpModalBtn'),
    navNewGameBtn: document.getElementById('navNewGameBtn'),

    chessBoard: document.getElementById('chessBoard'),
    floatingCheckBanner: document.getElementById('floatingCheckBanner'),
    floatingCheckText: document.getElementById('floatingCheckText'),

    opponentName: document.getElementById('opponentName'),
    opponentColorBadge: document.getElementById('opponentColorBadge'),
    opponentAvatar: document.getElementById('opponentAvatar'),
    opponentTurnBadge: document.getElementById('opponentTurnBadge'),
    opponentCapturedPieces: document.getElementById('opponentCapturedPieces'),
    opponentScoreAdvantage: document.getElementById('opponentScoreAdvantage'),
    opponentClockTime: document.getElementById('opponentClockTime'),
    opponentClockWrapper: document.getElementById('opponentClockWrapper'),

    selfName: document.getElementById('selfName'),
    selfColorBadge: document.getElementById('selfColorBadge'),
    selfAvatar: document.getElementById('selfAvatar'),
    selfTurnBadge: document.getElementById('selfTurnBadge'),
    selfCapturedPieces: document.getElementById('selfCapturedPieces'),
    selfScoreAdvantage: document.getElementById('selfScoreAdvantage'),
    selfClockTime: document.getElementById('selfClockTime'),
    selfClockWrapper: document.getElementById('selfClockWrapper'),

    sidebarTabs: document.querySelectorAll('.sidebar-tab-btn'),
    sidebarTabContents: document.querySelectorAll('.sidebar-tab-content'),

    modeTabs: document.querySelectorAll('.mode-tab-btn'),
    panelOnline: document.getElementById('panel-online'),
    panelOfflineLocal: document.getElementById('panel-offline_local'),
    panelBluetooth: document.getElementById('panel-bluetooth'),
    panelOfflineTab: document.getElementById('panel-offline_tab'),

    timerButtons: document.querySelectorAll('.timer-select-btn'),

    createGameBtn: document.getElementById('createGameBtn'),
    hostLinkBox: document.getElementById('hostLinkBox'),
    hostPeerBadge: document.getElementById('hostPeerBadge'),
    shareLinkInput: document.getElementById('shareLinkInput'),
    copyLinkBtn: document.getElementById('copyLinkBtn'),
    copyIcon: document.getElementById('copyIcon'),
    copyBtnText: document.getElementById('copyBtnText'),
    showQrBtn: document.getElementById('showQrBtn'),
    hostStatusMsg: document.getElementById('hostStatusMsg'),
    hostStatusMsgText: document.getElementById('hostStatusMsgText'),

    joinDefaultContent: document.getElementById('joinDefaultContent'),
    manualJoinInput: document.getElementById('manualJoinInput'),
    manualJoinBtn: document.getElementById('manualJoinBtn'),
    autoJoinState: document.getElementById('autoJoinState'),
    autoJoinSpinner: document.getElementById('autoJoinSpinner'),
    autoJoinStatusTitle: document.getElementById('autoJoinStatusTitle'),
    autoJoinHostText: document.getElementById('autoJoinHostText'),
    autoJoinDiagnosticMsg: document.getElementById('autoJoinDiagnosticMsg'),
    retryJoinBtn: document.getElementById('retryJoinBtn'),
    cancelJoinBtn: document.getElementById('cancelJoinBtn'),

    autoFlipToggle: document.getElementById('autoFlipToggle'),
    startPassPlayBtn: document.getElementById('startPassPlayBtn'),
    bluetoothSupportBadge: document.getElementById('bluetoothSupportBadge'),
    bluetoothDesc: document.getElementById('bluetoothDesc'),
    scanBluetoothBtn: document.getElementById('scanBluetoothBtn'),
    startBtSimulationBtn: document.getElementById('startBtSimulationBtn'),

    dualChannelInput: document.getElementById('dualChannelInput'),
    openDualWindowBtn: document.getElementById('openDualWindowBtn'),
    startBroadcastWhiteBtn: document.getElementById('startBroadcastWhiteBtn'),
    startBroadcastBlackBtn: document.getElementById('startBroadcastBlackBtn'),

    verdictStatusTitle: document.getElementById('verdictStatusTitle'),
    verdictStatusDesc: document.getElementById('verdictStatusDesc'),
    furinaQuoteText: document.getElementById('furinaQuoteText'),
    moveCountBadge: document.getElementById('moveCountBadge'),

    moveLogContainer: document.getElementById('moveLogContainer'),
    emptyMovePlaceholder: document.getElementById('emptyMovePlaceholder'),
    moveLogList: document.getElementById('moveLogList'),
    liveBoardBtn: document.getElementById('liveBoardBtn'),

    chatMessages: document.getElementById('chatMessages'),
    chatForm: document.getElementById('chatForm'),
    chatInput: document.getElementById('chatInput'),

    activeThemeLabel: document.getElementById('activeThemeLabel'),
    boardThemeSwatches: document.querySelectorAll('.board-theme-swatch'),
    animSpeedButtons: document.querySelectorAll('.anim-speed-btn'),
    toggleLegalDots: document.getElementById('toggleLegalDots'),
    toggleCoords: document.getElementById('toggleCoords'),
    testSoundBtn: document.getElementById('testSoundBtn'),
    soundStyleButtons: document.querySelectorAll('.sound-style-btn'),
    sfxVolumeSlider: document.getElementById('sfxVolumeSlider'),
    sfxVolumeLabel: document.getElementById('sfxVolumeLabel'),
    modalMusicToggleBtn: document.getElementById('modalMusicToggleBtn'),
    musicVolumeSlider: document.getElementById('musicVolumeSlider'),
    musicVolumeLabel: document.getElementById('musicVolumeLabel'),
    meteredApiKeyInput: document.getElementById('meteredApiKeyInput'),
    saveTurnKeyBtn: document.getElementById('saveTurnKeyBtn'),
    settingsPeerIdInput: document.getElementById('settingsPeerIdInput'),
    settingsCopyPeerIdBtn: document.getElementById('settingsCopyPeerIdBtn'),
    resetSettingsBtn: document.getElementById('resetSettingsBtn'),

    takebackBtn: document.getElementById('takebackBtn'),
    takebackBtnText: document.getElementById('takebackBtnText'),
    offerDrawBtn: document.getElementById('offerDrawBtn'),
    resignBtn: document.getElementById('resignBtn'),
    flipBoardBtn: document.getElementById('flipBoardBtn'),
    fenCopyBtn: document.getElementById('fenCopyBtn'),
    pgnCopyBtn: document.getElementById('pgnCopyBtn'),

    promotionModal: document.getElementById('promotionModal'),
    promoImgQ: document.getElementById('promoImgQ'),
    promoImgR: document.getElementById('promoImgR'),
    promoImgB: document.getElementById('promoImgB'),
    promoImgN: document.getElementById('promoImgN'),

    takebackModal: document.getElementById('takebackModal'),
    takebackPromptText: document.getElementById('takebackPromptText'),
    acceptTakebackBtn: document.getElementById('acceptTakebackBtn'),
    declineTakebackBtn: document.getElementById('declineTakebackBtn'),

    actionModal: document.getElementById('actionModal'),
    actionModalIcon: document.getElementById('actionModalIcon'),
    actionModalTitle: document.getElementById('actionModalTitle'),
    actionModalText: document.getElementById('actionModalText'),
    actionModalAcceptBtn: document.getElementById('actionModalAcceptBtn'),
    actionModalDeclineBtn: document.getElementById('actionModalDeclineBtn'),

    gameOverModal: document.getElementById('gameOverModal'),
    gameOverIcon: document.getElementById('gameOverIcon'),
    gameOverTitle: document.getElementById('gameOverTitle'),
    gameOverSubtitle: document.getElementById('gameOverSubtitle'),
    gameOverQuote: document.getElementById('gameOverQuote'),
    rematchBtn: document.getElementById('rematchBtn'),
    closeGameOverModalBtn: document.getElementById('closeGameOverModalBtn'),

    qrModal: document.getElementById('qrModal'),
    qrImage: document.getElementById('qrImage'),
    closeQrModalBtn: document.getElementById('closeQrModalBtn'),

    helpModal: document.getElementById('helpModal'),
    closeHelpModalBtn: document.getElementById('closeHelpModalBtn'),
    dismissHelpBtn: document.getElementById('dismissHelpBtn'),

    toastContainer: document.getElementById('toastContainer')
  };
}

export function savePreferences() {
  try {
    const prefs = {
      currentTheme: state.currentTheme,
      animSpeedDuration: state.animSpeedDuration,
      showLegalDots: state.showLegalDots,
      showCoordinates: state.showCoordinates,
      soundStyle: state.soundStyle,
      soundVolume: state.soundVolume,
      musicVolume: state.musicVolume,
      autoFlipEnabled: state.autoFlipEnabled,
      meteredApiKey: state.meteredApiKey
    };
    localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
  } catch (e) {
    // Ignore storage errors in private mode
  }
}

export function loadPreferences() {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (!raw) return;
    const prefs = JSON.parse(raw);
    if (prefs.currentTheme) state.currentTheme = prefs.currentTheme;
    if (typeof prefs.animSpeedDuration === 'number') state.animSpeedDuration = prefs.animSpeedDuration;
    if (typeof prefs.showLegalDots === 'boolean') state.showLegalDots = prefs.showLegalDots;
    if (typeof prefs.showCoordinates === 'boolean') state.showCoordinates = prefs.showCoordinates;
    if (prefs.soundStyle) state.soundStyle = prefs.soundStyle;
    if (typeof prefs.soundVolume === 'number') state.soundVolume = prefs.soundVolume;
    if (typeof prefs.musicVolume === 'number') state.musicVolume = prefs.musicVolume;
    if (typeof prefs.autoFlipEnabled === 'boolean') state.autoFlipEnabled = prefs.autoFlipEnabled;
    if (typeof prefs.meteredApiKey === 'string') state.meteredApiKey = prefs.meteredApiKey;
  } catch (e) {
    // Ignore invalid JSON
  }
}

export function saveGameSession() {
  if (!state.game) return;
  try {
    if (state.currentMode === 'offline_local' && !state.isGameOver && state.game.history().length > 0) {
      const data = {
        mode: state.currentMode,
        pgn: state.game.pgn(),
        timePreset: state.timePreset,
        whiteTime: state.whiteTime,
        blackTime: state.blackTime
      };
      sessionStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(data));
    }
  } catch (e) {
    // Ignore storage errors
  }
}

export function loadGameSession() {
  try {
    const raw = sessionStorage.getItem(STORAGE_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function clearGameSession() {
  try {
    sessionStorage.removeItem(STORAGE_SESSION_KEY);
  } catch (e) {
    // Ignore
  }
}

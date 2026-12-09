// ============================================================================
// UI RENDERING, MODALS, TOASTS & SETTINGS HELPERS
// ============================================================================

import { BOARD_THEMES, FURINA_QUOTES, escapeHTML } from './config.js';
import { state, savePreferences } from './state.js';
import { playSound } from './audio.js';
import { updateClockDisplay } from './clock.js';

let activeModalPromptResolver = null;
let onSelectPlyCallback = null;

export function setOnSelectPlyCallback(cb) {
  onSelectPlyCallback = cb;
}

export function showToast(message, type = 'info') {
  const { dom } = state;
  if (!dom.toastContainer) return;

  const toast = document.createElement('div');
  toast.className = `p-2.5 px-3 rounded-lg shadow-xl border backdrop-blur-md flex items-center gap-2 text-xs font-medium tracking-wide animate-scale-up pointer-events-auto ${
    type === 'success'
      ? 'bg-surface-900 text-hydro-300 border-hydro-500/40'
      : type === 'warning'
      ? 'bg-surface-900 text-amber-300 border-amber-500/40'
      : type === 'error'
      ? 'bg-surface-900 text-rose-300 border-rose-500/40'
      : 'bg-surface-900 text-slate-200 border-white/10'
  }`;

  const icon =
    type === 'success' ? 'fa-circle-check text-hydro-400' :
    type === 'warning' ? 'fa-triangle-exclamation text-amber-400' :
    type === 'error' ? 'fa-circle-xmark text-rose-400' : 'fa-circle-info text-slate-400';

  toast.innerHTML = `<i class="fa-solid ${icon} text-xs shrink-0"></i><span>${escapeHTML(message)}</span>`;
  dom.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

export function setFurinaQuote(category) {
  const quotes = FURINA_QUOTES[category] || FURINA_QUOTES.welcome;
  const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
  if (state.dom.furinaQuoteText) {
    state.dom.furinaQuoteText.textContent = randomQuote;
  }
}

export function setBadgeVisible(el, visible, displayClass = 'flex') {
  if (!el) return;
  if (visible) {
    el.classList.remove('hidden');
    el.classList.add(displayClass);
  } else {
    el.classList.add('hidden');
    el.classList.remove(displayClass);
  }
}

export function showActionPrompt(title, text, icon = 'fa-handshake') {
  const { dom } = state;
  return new Promise((resolve) => {
    activeModalPromptResolver = resolve;
    if (dom.actionModalTitle) dom.actionModalTitle.textContent = title;
    if (dom.actionModalText) dom.actionModalText.textContent = text;
    if (dom.actionModalIcon) dom.actionModalIcon.className = `fa-solid ${icon} text-2xl text-hydro-400 mb-2`;
    if (dom.actionModal) {
      dom.actionModal.classList.remove('hidden');
      dom.actionModal.classList.add('flex');
    }
  });
}

export function closeActionPrompt(result) {
  const { dom } = state;
  if (dom.actionModal) {
    dom.actionModal.classList.add('hidden');
    dom.actionModal.classList.remove('flex');
  }
  if (activeModalPromptResolver) {
    const resolver = activeModalPromptResolver;
    activeModalPromptResolver = null;
    resolver(result);
  }
}

export function updateConnectionPill(status, text) {
  const { dom } = state;
  if (dom.connectionPillText) dom.connectionPillText.textContent = text;
  const dot = dom.connectionPill ? dom.connectionPill.querySelector('span:first-child') : null;
  if (dot) {
    dot.className =
      'w-1.5 h-1.5 rounded-full ' +
      (status === 'connected' ? 'bg-emerald-400' :
       status === 'waiting' ? 'bg-hydro-400 animate-ping' :
       status === 'connecting' ? 'bg-amber-400 animate-ping' : 'bg-rose-400');
  }
}

export function generateQrToImage(text, imgEl) {
  if (!imgEl || !text) return;
  try {
    if (typeof window.qrcode === 'function') {
      const qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      imgEl.src = qr.createDataURL(6, 4);
      return;
    }
  } catch (e) {
    console.warn('Local QR generation failed:', e);
  }
  imgEl.alt = 'QR Generator unavailable offline';
}

export function switchSidebarTab(targetTabId) {
  const { dom } = state;
  dom.sidebarTabs.forEach((tab) => {
    tab.classList.toggle('active', tab.getAttribute('data-tab') === targetTabId);
  });

  dom.sidebarTabContents.forEach((content) => {
    content.classList.toggle('active', content.id === targetTabId);
  });

  if (window.innerWidth < 1024) {
    const el = document.getElementById(targetTabId);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }
}

export function setBoardTheme(themeKey, silent = false) {
  const theme = BOARD_THEMES[themeKey] || BOARD_THEMES.fontaine;
  state.currentTheme = themeKey;

  document.documentElement.style.setProperty('--square-light', theme.light);
  document.documentElement.style.setProperty('--square-dark', theme.dark);

  if (state.dom.activeThemeLabel) {
    state.dom.activeThemeLabel.textContent = theme.name;
  }

  state.dom.boardThemeSwatches.forEach((swatch) => {
    swatch.classList.toggle('active', swatch.getAttribute('data-theme') === themeKey);
  });

  savePreferences();
  if (!silent) showToast(`Board theme: ${theme.name}`, 'info');
}

export function setAnimationSpeed(speedKey, silent = false) {
  state.dom.animSpeedButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-speed') === speedKey);
  });

  if (speedKey === 'fast') state.animSpeedDuration = 140;
  else if (speedKey === 'slow') state.animSpeedDuration = 380;
  else state.animSpeedDuration = 230;

  if (state.board && state.board.config) {
    state.board.config.moveSpeed = state.animSpeedDuration;
  }

  savePreferences();
  if (!silent) showToast(`Animation speed: ${speedKey.toUpperCase()}`, 'info');
}

export function applyPreferencesToUI() {
  const { dom } = state;
  setBoardTheme(state.currentTheme, true);

  const speedKey = state.animSpeedDuration <= 150 ? 'fast' : state.animSpeedDuration >= 350 ? 'slow' : 'normal';
  setAnimationSpeed(speedKey, true);

  if (dom.toggleLegalDots) dom.toggleLegalDots.checked = state.showLegalDots;
  document.body.classList.toggle('hide-legal-dots', !state.showLegalDots);

  if (dom.toggleCoords) dom.toggleCoords.checked = state.showCoordinates;
  document.body.classList.toggle('hide-coords', !state.showCoordinates);

  if (dom.autoFlipToggle) dom.autoFlipToggle.checked = state.autoFlipEnabled;

  dom.soundStyleButtons.forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-style') === state.soundStyle);
  });

  const sfxPct = Math.round(state.soundVolume * 100);
  if (dom.sfxVolumeSlider) dom.sfxVolumeSlider.value = sfxPct;
  if (dom.sfxVolumeLabel) dom.sfxVolumeLabel.textContent = `${sfxPct}%`;

  const musicPct = Math.round(state.musicVolume * 100);
  if (dom.musicVolumeSlider) dom.musicVolumeSlider.value = musicPct;
  if (dom.musicVolumeLabel) dom.musicVolumeLabel.textContent = `${musicPct}%`;

  if (dom.meteredApiKeyInput && state.meteredApiKey) {
    dom.meteredApiKeyInput.value = state.meteredApiKey;
  }
}

export function updateUI() {
  const { dom, game } = state;
  if (!game) return;

  const isMyTurn = game.turn() === state.myColor;
  const currentTurnColor = game.turn() === 'w' ? 'White' : 'Black';

  const moveNumber = Math.floor(game.history().length / 2) + 1;
  dom.moveCountBadge.textContent = `Move ${moveNumber} (${currentTurnColor})`;

  if (state.currentMode === 'offline_local') {
    setBadgeVisible(dom.selfTurnBadge, true, 'flex');
    dom.selfTurnBadge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> ${currentTurnColor} to move`;
    setBadgeVisible(dom.opponentTurnBadge, false, 'flex');

    dom.verdictStatusTitle.textContent = `Pass & Play: ${currentTurnColor}'s Move`;
    dom.verdictStatusDesc.textContent = 'Play on the shared screen.';
  } else if (!state.isConnected) {
    setBadgeVisible(dom.selfTurnBadge, true, 'flex');
    dom.selfTurnBadge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> waiting`;
    setBadgeVisible(dom.opponentTurnBadge, false, 'flex');

    dom.verdictStatusTitle.textContent = 'Awaiting Opponent';
    dom.verdictStatusDesc.textContent = 'Share your invite link or connect to begin.';
  } else if (state.isGameOver) {
    setBadgeVisible(dom.selfTurnBadge, false, 'flex');
    setBadgeVisible(dom.opponentTurnBadge, false, 'flex');
    dom.verdictStatusTitle.textContent = 'Game Over';
    dom.verdictStatusDesc.textContent = 'The duel has concluded.';
  } else if (isMyTurn) {
    setBadgeVisible(dom.selfTurnBadge, true, 'flex');
    dom.selfTurnBadge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> your move`;
    setBadgeVisible(dom.opponentTurnBadge, false, 'flex');

    dom.verdictStatusTitle.textContent = 'Your Move';
    dom.verdictStatusDesc.textContent = `Drag or tap a piece to play (${state.myColor === 'w' ? 'White' : 'Black'}).`;
  } else {
    setBadgeVisible(dom.selfTurnBadge, false, 'flex');
    setBadgeVisible(dom.opponentTurnBadge, true, 'flex');

    dom.verdictStatusTitle.textContent = "Opponent's Move";
    dom.verdictStatusDesc.textContent = `Waiting for opponent (${state.opponentColor === 'w' ? 'White' : 'Black'})...`;
  }

  updateCapturedPieces();
  renderMoveHistory();
  updateClockDisplay();
}

export function updateCapturedPieces() {
  const { dom, game } = state;
  const starting = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const values = { p: 1, n: 3, b: 3, r: 5, q: 9 };

  const currentCounts = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 }
  };

  const fenBoard = game.fen().split(' ')[0];
  for (const char of fenBoard) {
    const lower = char.toLowerCase();
    if (['p', 'n', 'b', 'r', 'q'].includes(lower)) {
      const color = char === lower ? 'b' : 'w';
      currentCounts[color][lower]++;
    }
  }

  const whiteCaptures = [];
  let whiteScore = 0;
  const blackCaptures = [];
  let blackScore = 0;

  for (const type of ['q', 'r', 'b', 'n', 'p']) {
    const missingBlack = starting[type] - currentCounts.b[type];
    for (let i = 0; i < missingBlack; i++) {
      whiteCaptures.push(type);
      whiteScore += values[type];
    }

    const missingWhite = starting[type] - currentCounts.w[type];
    for (let i = 0; i < missingWhite; i++) {
      blackCaptures.push(type);
      blackScore += values[type];
    }
  }

  const whiteAdvantage = whiteScore - blackScore;
  const blackAdvantage = blackScore - whiteScore;
  const symbols = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' };

  const myCaptures = state.myColor === 'w' ? whiteCaptures : blackCaptures;
  const myAdvantage = state.myColor === 'w' ? whiteAdvantage : blackAdvantage;
  const oppCaptures = state.myColor === 'w' ? blackCaptures : whiteCaptures;
  const oppAdvantage = state.myColor === 'w' ? blackAdvantage : whiteAdvantage;

  dom.selfCapturedPieces.textContent = myCaptures.map((p) => symbols[p]).join('');
  dom.selfScoreAdvantage.textContent = myAdvantage > 0 ? `+${myAdvantage}` : '';

  dom.opponentCapturedPieces.textContent = oppCaptures.map((p) => symbols[p]).join('');
  dom.opponentScoreAdvantage.textContent = oppAdvantage > 0 ? `+${oppAdvantage}` : '';
}

export function renderMoveHistory() {
  const { dom, game } = state;
  const history = game.history();

  if (dom.liveBoardBtn) {
    dom.liveBoardBtn.classList.toggle('hidden', state.reviewPly === null);
  }

  if (history.length === 0) {
    dom.emptyMovePlaceholder.classList.remove('hidden');
    dom.moveLogList.innerHTML = '';
    return;
  }

  dom.emptyMovePlaceholder.classList.add('hidden');
  let html = '';

  for (let i = 0; i < history.length; i += 2) {
    const moveNum = Math.floor(i / 2) + 1;
    const whiteMove = history[i];
    const blackMove = history[i + 1] || '';
    const isLatestPair = i + 2 >= history.length;

    const wActive = state.reviewPly === i + 1 ? 'active-ply' : '';
    const bActive = state.reviewPly === i + 2 ? 'active-ply' : '';

    html += `
      <div class="flex items-center px-2 py-1 rounded text-xs ${
        isLatestPair ? 'bg-white/[0.06] text-white font-bold' : 'text-slate-300'
      }">
        <span class="w-8 text-slate-500 font-mono text-[11px]">${moveNum}.</span>
        <span class="flex-1 font-mono"><button type="button" class="move-cell-btn ${wActive}" data-ply="${i + 1}">${escapeHTML(whiteMove)}</button></span>
        <span class="flex-1 font-mono text-hydro-300">${blackMove ? `<button type="button" class="move-cell-btn ${bActive}" data-ply="${i + 2}">${escapeHTML(blackMove)}</button>` : ''}</span>
      </div>
    `;
  }

  dom.moveLogList.innerHTML = html;
  dom.moveLogList.querySelectorAll('.move-cell-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ply = parseInt(btn.getAttribute('data-ply'), 10);
      if (onSelectPlyCallback) onSelectPlyCallback(ply);
    });
  });

  if (state.reviewPly === null) {
    dom.moveLogContainer.scrollTop = dom.moveLogContainer.scrollHeight;
  }
}

export function appendChatMessage(sender, text, type = 'opponent') {
  const { dom } = state;
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const bubble = document.createElement('div');

  if (type === 'self') {
    bubble.className = 'chat-bubble-self p-2 max-w-[85%] ml-auto text-hydro-200 text-xs';
    bubble.innerHTML = `
      <div class="flex items-center justify-between gap-2 text-[9px] text-hydro-400 font-semibold mb-0.5">
        <span>You</span><span>${time}</span>
      </div>
      <p class="break-words">${escapeHTML(text)}</p>
    `;
  } else if (type === 'opponent') {
    bubble.className = 'chat-bubble-opponent p-2 max-w-[85%] mr-auto text-slate-200 text-xs';
    bubble.innerHTML = `
      <div class="flex items-center justify-between gap-2 text-[9px] text-gold-400 font-semibold mb-0.5">
        <span>${escapeHTML(sender)}</span><span>${time}</span>
      </div>
      <p class="break-words">${escapeHTML(text)}</p>
    `;
  } else {
    bubble.className = 'p-1.5 text-center text-[10.5px] text-slate-400 italic';
    bubble.textContent = text;
  }

  dom.chatMessages.appendChild(bubble);
  dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
}

export function triggerGameOverModal(title, subtitle, quote, isWinner) {
  const { dom } = state;
  dom.gameOverTitle.textContent = title;
  dom.gameOverSubtitle.textContent = subtitle;
  dom.gameOverQuote.textContent = quote;

  if (isWinner === true) {
    dom.gameOverIcon.className = 'fa-solid fa-trophy text-gold-400';
  } else if (isWinner === false) {
    dom.gameOverIcon.className = 'fa-solid fa-heart-crack text-rose-400';
  } else {
    dom.gameOverIcon.className = 'fa-solid fa-scale-balanced text-hydro-400';
  }

  dom.gameOverModal.classList.remove('hidden');
  dom.gameOverModal.classList.add('flex');
}

export function closeGameOverModal() {
  const { dom } = state;
  dom.gameOverModal.classList.add('hidden');
  dom.gameOverModal.classList.remove('flex');
}

export function openPromotionModal() {
  const { dom, game } = state;
  const promoColor = game.turn();
  const prefix = promoColor === 'w' ? 'w' : 'b';
  if (dom.promoImgQ) dom.promoImgQ.src = `assets/pieces/${prefix}Q.svg`;
  if (dom.promoImgR) dom.promoImgR.src = `assets/pieces/${prefix}R.svg`;
  if (dom.promoImgB) dom.promoImgB.src = `assets/pieces/${prefix}B.svg`;
  if (dom.promoImgN) dom.promoImgN.src = `assets/pieces/${prefix}N.svg`;

  if (dom.promotionModal) {
    dom.promotionModal.classList.remove('hidden');
    dom.promotionModal.classList.add('flex');
  }
  playSound('droplet');
}

export function closePromotionModal() {
  if (state.dom.promotionModal) {
    state.dom.promotionModal.classList.add('hidden');
    state.dom.promotionModal.classList.remove('flex');
  }
}

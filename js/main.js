// ============================================================================
// MAIN APPLICATION ENTRY: CHESS ENGINE, MODES, CLICK-TO-MOVE & EVENTS
// ============================================================================

import { FURINA_QUOTES, extractPeerId, formatTime } from './config.js';
import {
  state,
  cacheDom,
  loadPreferences,
  savePreferences,
  saveGameSession,
  loadGameSession,
  clearGameSession
} from './state.js';
import { playSound, toggleBackgroundMusic } from './audio.js';
import { resetClocks, startClock, stopClock, updateClockDisplay } from './clock.js';
import {
  showToast,
  setFurinaQuote,
  showActionPrompt,
  closeActionPrompt,
  updateConnectionPill,
  switchSidebarTab,
  setBoardTheme,
  setAnimationSpeed,
  applyPreferencesToUI,
  updateUI,
  appendChatMessage,
  triggerGameOverModal,
  closeGameOverModal,
  openPromotionModal,
  closePromotionModal,
  setOnSelectPlyCallback
} from './ui.js';
import {
  setIncomingDataHandler,
  sendWebRTC,
  initHost,
  initJoiner
} from './webrtc.js';

// ============================================================================
// CHESS ENGINE, DRAG-AND-DROP & CLICK-TO-MOVE
// ============================================================================

function initChess() {
  state.game = new window.Chess();

  const config = {
    draggable: true,
    position: 'start',
    orientation: state.myColor === 'w' ? 'white' : 'black',
    pieceTheme: 'assets/pieces/{piece}.svg',
    moveSpeed: state.animSpeedDuration,
    snapbackSpeed: 150,
    snapSpeed: 70,
    onDragStart: handleDragStart,
    onDrop: handleDrop,
    onSnapEnd: handleSnapEnd
  };

  state.board = window.Chessboard('chessBoard', config);

  // Click-to-Move listener on board squares (supports mobile tap & desktop click)
  window.$('#chessBoard').on('click', '.square-55d63', function () {
    const square = window.$(this).attr('data-square');
    if (square) handleSquareClick(square);
  });

  window.addEventListener('resize', () => {
    if (state.board) {
      state.board.resize();
      reapplyLastMoveHighlights();
    }
  });

  updateUI();
}

function canMovePiece(pieceColor) {
  const { game } = state;
  if (!game || game.game_over() || state.isGameOver) return false;
  if (state.reviewPly !== null) return false; // In historical preview

  if (state.currentMode === 'offline_local') {
    return pieceColor === game.turn();
  }
  if (state.currentMode === 'online' && !state.isConnected) {
    return false;
  }
  return game.turn() === state.myColor && pieceColor === state.myColor;
}

function handleSquareClick(square) {
  const { game } = state;
  if (!game || game.game_over() || state.isGameOver) return;

  if (state.reviewPly !== null) {
    exitHistoryReview();
    return;
  }

  if (state.currentMode === 'online' && !state.isConnected) {
    showToast('Connect with opponent to start playing!', 'warning');
    return;
  }

  // If a piece is already selected, try moving to clicked square
  if (state.selectedSquare) {
    if (state.selectedSquare === square) {
      state.selectedSquare = null;
      removeSquareHighlights();
      return;
    }

    const clickedPiece = game.get(square);
    // Switch selection if clicking another friendly piece
    if (clickedPiece && canMovePiece(clickedPiece.color)) {
      state.selectedSquare = square;
      highlightLegalMoves(square);
      return;
    }

    const from = state.selectedSquare;
    state.selectedSquare = null;
    removeSquareHighlights();

    if (attemptMove(from, square)) {
      state.board.position(game.fen(), true);
      reapplyLastMoveHighlights();
      if (state.currentMode === 'offline_local' && state.autoFlipEnabled && !state.isGameOver) {
        state.board.orientation(game.turn() === 'w' ? 'white' : 'black');
      }
      return;
    }
  }

  // Select a friendly piece
  const piece = game.get(square);
  if (piece && canMovePiece(piece.color)) {
    state.selectedSquare = square;
    highlightLegalMoves(square);
  }
}

function handleDragStart(source, piece) {
  if (state.reviewPly !== null) {
    exitHistoryReview();
    return false;
  }
  if (state.game.game_over() || state.isGameOver) return false;

  if (state.currentMode === 'offline_local') {
    const turn = state.game.turn();
    if ((turn === 'w' && piece.search(/^b/) !== -1) || (turn === 'b' && piece.search(/^w/) !== -1)) {
      return false;
    }
    state.selectedSquare = source;
    highlightLegalMoves(source);
    return true;
  }

  if (state.currentMode === 'online' && !state.isConnected) {
    showToast('Connect with opponent to start playing!', 'warning');
    return false;
  }

  if (state.game.turn() !== state.myColor) return false;
  if ((state.myColor === 'w' && piece.search(/^b/) !== -1) || (state.myColor === 'b' && piece.search(/^w/) !== -1)) {
    return false;
  }

  state.selectedSquare = source;
  highlightLegalMoves(source);
  return true;
}

function attemptMove(source, target) {
  const { game } = state;
  if (source === target) return false;

  if (isPromotionMove(source, target)) {
    const testMove = game.move({ from: source, to: target, promotion: 'q' });
    if (testMove === null) return false;
    game.undo();
    state.pendingPromotion = { source, target };
    openPromotionModal();
    return false;
  }

  const move = game.move({ from: source, to: target, promotion: 'q' });
  if (move === null) return false;

  onMoveExecuted(move);
  broadcastMove(move);
  return true;
}

function handleDrop(source, target) {
  state.selectedSquare = null;
  removeSquareHighlights();
  if (source === target) return;

  if (isPromotionMove(source, target)) {
    const testMove = state.game.move({ from: source, to: target, promotion: 'q' });
    if (testMove === null) return 'snapback';
    state.game.undo();
    state.pendingPromotion = { source, target };
    openPromotionModal();
    return 'snapback';
  }

  const move = state.game.move({ from: source, to: target, promotion: 'q' });
  if (move === null) return 'snapback';

  onMoveExecuted(move);
  broadcastMove(move);
}

function handleSnapEnd() {
  state.board.position(state.game.fen(), true);
  reapplyLastMoveHighlights();

  if (state.currentMode === 'offline_local' && state.autoFlipEnabled && !state.isGameOver) {
    const nextTurn = state.game.turn();
    state.board.orientation(nextTurn === 'w' ? 'white' : 'black');
  }
}

function isPromotionMove(source, target) {
  const piece = state.game.get(source);
  if (!piece || piece.type !== 'p') return false;
  if (piece.color !== state.game.turn()) return false;
  const targetRank = target.charAt(1);
  return (piece.color === 'w' && targetRank === '8') || (piece.color === 'b' && targetRank === '1');
}

function onMoveExecuted(move) {
  state.reviewPly = null;
  state.lastMoveSquares.from = move.from;
  state.lastMoveSquares.to = move.to;

  playSound(move.captured ? 'capture' : 'move');

  if (state.timePreset.base > 0) {
    if (move.color === 'w') state.whiteTime += state.timePreset.inc;
    else state.blackTime += state.timePreset.inc;

    if (!state.clockRunning) {
      startClock();
    } else {
      state.lastClockTick = Date.now();
      updateClockDisplay();
    }
  }

  saveGameSession();
  updateUI();
  reapplyLastMoveHighlights();
  checkGameStatus();
}

function broadcastMove(move) {
  const packet = {
    type: 'move',
    from: move.from,
    to: move.to,
    promotion: move.promotion,
    san: move.san,
    fen: state.game.fen(),
    whiteTime: state.whiteTime,
    blackTime: state.blackTime
  };

  if (state.currentMode === 'online') {
    sendWebRTC(packet);
  } else if (state.currentMode === 'offline_tab' && state.broadcastChan) {
    state.broadcastChan.postMessage(packet);
  }
}

function removeSquareHighlights() {
  window.$('#chessBoard .square-55d63').removeClass(
    'highlight-legal highlight-legal-capture highlight-selected'
  );
}

function highlightLegalMoves(source) {
  removeSquareHighlights();
  window.$('#chessBoard .square-' + source).addClass('highlight-selected');

  if (!state.showLegalDots) return;

  const moves = state.game.moves({ square: source, verbose: true });
  for (let i = 0; i < moves.length; i++) {
    const destSquare = moves[i].to;
    const $square = window.$('#chessBoard .square-' + destSquare);
    $square.addClass(moves[i].captured ? 'highlight-legal-capture' : 'highlight-legal');
  }
}

function reapplyLastMoveHighlights() {
  window.$('#chessBoard .square-55d63').removeClass('highlight-last-move highlight-check');

  if (state.lastMoveSquares.from && state.lastMoveSquares.to) {
    window.$('#chessBoard .square-' + state.lastMoveSquares.from).addClass('highlight-last-move');
    window.$('#chessBoard .square-' + state.lastMoveSquares.to).addClass('highlight-last-move');
  }

  if (state.reviewPly === null && state.game && state.game.in_check()) {
    const kingSquare = findKingSquare(state.game.turn());
    if (kingSquare) {
      window.$('#chessBoard .square-' + kingSquare).addClass('highlight-check');
    }
  }
}

function findKingSquare(color) {
  const b = state.game.board();
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = b[r][c];
      if (piece && piece.type === 'k' && piece.color === color) {
        return files[c] + (8 - r);
      }
    }
  }
  return null;
}

function selectPromotionPiece(pieceType) {
  closePromotionModal();
  if (!state.pendingPromotion) return;

  const { source, target } = state.pendingPromotion;
  state.pendingPromotion = null;

  const move = state.game.move({ from: source, to: target, promotion: pieceType });
  if (move) {
    state.board.position(state.game.fen(), true);
    onMoveExecuted(move);
    broadcastMove(move);
  }
}

// ============================================================================
// MOVE HISTORY REPLAY
// ============================================================================

function previewMoveAtPly(ply) {
  const history = state.game.history({ verbose: true });
  if (ply < 1 || ply > history.length) return;

  if (ply === history.length) {
    exitHistoryReview();
    return;
  }

  const tempGame = new window.Chess();
  for (let i = 0; i < ply; i++) {
    tempGame.move(history[i]);
  }

  state.reviewPly = ply;
  state.board.position(tempGame.fen(), true);
  state.lastMoveSquares = {
    from: history[ply - 1].from,
    to: history[ply - 1].to
  };
  reapplyLastMoveHighlights();
  updateUI();
}

function exitHistoryReview() {
  if (state.reviewPly === null) return;
  state.reviewPly = null;
  const hist = state.game.history({ verbose: true });
  if (hist.length > 0) {
    const last = hist[hist.length - 1];
    state.lastMoveSquares = { from: last.from, to: last.to };
  } else {
    state.lastMoveSquares = { from: null, to: null };
  }
  state.board.position(state.game.fen(), true);
  reapplyLastMoveHighlights();
  updateUI();
}

// ============================================================================
// TAKEBACK, GAME STATUS & REMATCH
// ============================================================================

function handleTakebackRequest() {
  if (state.game.history().length === 0) {
    showToast('No moves made yet.', 'warning');
    return;
  }

  if (state.currentMode === 'offline_local') {
    executeUndo(1);
    showToast('Move retracted.', 'info');
    return;
  }

  if (state.currentMode === 'online' && !state.isConnected) {
    showToast('Connect with opponent to request takeback.', 'warning');
    return;
  }

  const isMyTurn = state.game.turn() === state.myColor;
  const plies = isMyTurn ? 2 : 1;

  if (state.game.history().length < plies) {
    showToast('Not enough moves to retract.', 'warning');
    return;
  }

  const packet = { type: 'takeback_request', plies };
  if (state.currentMode === 'online') sendWebRTC(packet);
  if (state.currentMode === 'offline_tab' && state.broadcastChan) state.broadcastChan.postMessage(packet);

  showToast('Takeback request sent to opponent...', 'info');
}

function executeUndo(plies = 1) {
  let undoneCount = 0;
  for (let i = 0; i < plies; i++) {
    if (state.game.undo()) undoneCount++;
  }
  if (undoneCount === 0) return;

  state.reviewPly = null;
  state.board.position(state.game.fen(), true);

  const hist = state.game.history({ verbose: true });
  if (hist.length > 0) {
    const last = hist[hist.length - 1];
    state.lastMoveSquares.from = last.from;
    state.lastMoveSquares.to = last.to;
  } else {
    state.lastMoveSquares = { from: null, to: null };
  }

  saveGameSession();
  updateUI();
  reapplyLastMoveHighlights();
  playSound('droplet');
}

function checkGameStatus() {
  const { game, dom } = state;
  const isMyTurn = game.turn() === state.myColor;

  if (game.in_check() && !game.in_checkmate()) {
    playSound('check');
    dom.floatingCheckBanner.classList.remove('hidden');
    dom.floatingCheckBanner.classList.add('flex');
    dom.floatingCheckText.textContent = isMyTurn ? 'Check! King imperiled!' : 'Opponent in Check!';
    setFurinaQuote('check');
  } else {
    dom.floatingCheckBanner.classList.add('hidden');
    dom.floatingCheckBanner.classList.remove('flex');
  }

  if (game.in_checkmate()) {
    state.isGameOver = true;
    stopClock();
    clearGameSession();
    const winnerColor = game.turn() === 'w' ? 'b' : 'w';
    const isWinner = winnerColor === state.myColor;

    if (state.currentMode === 'offline_local') {
      playSound('victory');
      triggerGameOverModal('Checkmate!', `${winnerColor === 'w' ? 'White' : 'Black'} wins!`, FURINA_QUOTES.checkmateWhite[0], null);
    } else if (isWinner) {
      playSound('victory');
      triggerGameOverModal('Victory by Checkmate!', 'Triumph! You have defeated the opposing sovereign.', winnerColor === 'w' ? FURINA_QUOTES.checkmateWhite[0] : FURINA_QUOTES.checkmateBlack[0], true);
    } else {
      playSound('defeat');
      triggerGameOverModal('Defeat by Checkmate', 'The curtains fall upon your king.', winnerColor === 'w' ? FURINA_QUOTES.checkmateWhite[1] : FURINA_QUOTES.checkmateBlack[1], false);
    }
    return;
  }

  if (game.in_stalemate()) {
    state.isGameOver = true;
    stopClock();
    clearGameSession();
    playSound('defeat');
    triggerGameOverModal('Stalemate (Draw)', 'No legal moves remain.', FURINA_QUOTES.draw[0], null);
    return;
  }

  if (game.in_threefold_repetition() || game.insufficient_material() || game.in_draw()) {
    state.isGameOver = true;
    stopClock();
    clearGameSession();
    playSound('defeat');
    triggerGameOverModal('Draw Declared', 'The game concludes in a draw.', FURINA_QUOTES.draw[0], null);
    return;
  }

  if (state.isConnected) {
    setFurinaQuote(isMyTurn ? 'yourTurn' : 'opponentTurn');
  }
}

function executeRematch() {
  closeGameOverModal();
  state.game.reset();
  state.reviewPly = null;

  if (state.currentMode !== 'offline_local') {
    const oldMyColor = state.myColor;
    state.myColor = oldMyColor === 'w' ? 'b' : 'w';
    state.opponentColor = oldMyColor;

    state.dom.selfName.textContent = state.myColor === 'w' ? 'You (White)' : 'You (Black)';
    state.dom.selfColorBadge.textContent = state.myColor === 'w' ? 'White' : 'Black';
    state.dom.opponentName.textContent = state.opponentColor === 'w' ? 'Opponent (White)' : 'Opponent (Black)';
    state.dom.opponentColorBadge.textContent = state.opponentColor === 'w' ? 'White' : 'Black';
  }

  state.board.orientation(state.myColor === 'w' ? 'white' : 'black');
  state.board.position('start', true);

  state.isGameOver = false;
  state.lastMoveSquares = { from: null, to: null };
  removeSquareHighlights();

  resetClocks();
  updateUI();
  setFurinaQuote('gameStart');
  playSound('victory');
  showToast('Rematch started! Curtains rise.', 'success');
}

// ============================================================================
// INCOMING DATA HANDLER
// ============================================================================

function handleIncomingData(data) {
  if (!data || typeof data !== 'object') return;
  const { game, dom } = state;

  switch (data.type) {
    case 'init': {
      if (data.timePreset) {
        state.timePreset = data.timePreset;
        state.whiteTime = data.whiteTime !== undefined ? data.whiteTime : state.timePreset.base;
        state.blackTime = data.blackTime !== undefined ? data.blackTime : state.timePreset.base;
        updateClockDisplay();
      }
      if (data.fen && data.fen !== game.fen()) {
        try {
          game.load(data.fen);
          state.board.position(data.fen, true);
        } catch (e) {
          console.warn('Failed to load init FEN:', e);
        }
      }
      break;
    }

    case 'move': {
      if (data.whiteTime !== undefined && data.blackTime !== undefined) {
        state.whiteTime = data.whiteTime;
        state.blackTime = data.blackTime;
      }

      let move = null;
      try {
        move = game.move({
          from: data.from,
          to: data.to,
          promotion: data.promotion || 'q'
        });
      } catch (e) {
        console.warn('Incoming move execution error:', e);
      }

      if (move) {
        state.board.position(game.fen(), true);
        onMoveExecuted(move);
      } else if (data.fen) {
        try {
          game.load(data.fen);
          state.board.position(data.fen, true);
          updateUI();
          checkGameStatus();
        } catch (e) {
          console.error('Incoming FEN sync error:', e);
        }
      }

      if (!state.clockRunning && state.timePreset.base > 0) {
        startClock();
      }
      break;
    }

    case 'takeback_request': {
      playSound('droplet');
      const pliesToUndo = data.plies || 1;
      state.pendingTakebackPlies = pliesToUndo;
      if (dom.takebackPromptText) {
        dom.takebackPromptText.textContent = `Opponent requests to retract ${pliesToUndo === 2 ? 'their last move' : 'the last move'}. Allow it?`;
      }
      if (dom.takebackModal) {
        dom.takebackModal.classList.remove('hidden');
        dom.takebackModal.classList.add('flex');
      }
      break;
    }

    case 'takeback_response': {
      if (data.accepted) {
        executeUndo(data.plies || 1);
        showToast('Takeback granted! Move rewound.', 'success');
      } else {
        showToast('Opponent declined takeback.', 'warning');
      }
      break;
    }

    case 'chat': {
      appendChatMessage(data.sender, data.text, 'opponent');
      playSound('droplet');
      break;
    }

    case 'draw_offer': {
      playSound('check');
      showActionPrompt('Draw Offered', 'Opponent offers a peaceful draw. Accept?', 'fa-handshake').then((acceptDraw) => {
        const drawResp = { type: 'draw_response', accepted: acceptDraw };
        if (state.currentMode === 'online') sendWebRTC(drawResp);
        if (state.currentMode === 'offline_tab' && state.broadcastChan) state.broadcastChan.postMessage(drawResp);

        if (acceptDraw) {
          state.isGameOver = true;
          stopClock();
          clearGameSession();
          triggerGameOverModal('Draw Agreed', 'Both players agreed to a draw.', FURINA_QUOTES.draw[0], null);
        } else {
          showToast('Draw offer declined.', 'info');
        }
      });
      break;
    }

    case 'draw_response': {
      if (data.accepted) {
        state.isGameOver = true;
        stopClock();
        clearGameSession();
        triggerGameOverModal('Draw Agreed', 'Opponent accepted the draw.', FURINA_QUOTES.draw[0], null);
      } else {
        showToast('Draw offer declined.', 'warning');
      }
      break;
    }

    case 'resign': {
      state.isGameOver = true;
      stopClock();
      clearGameSession();
      playSound('victory');
      triggerGameOverModal('Victory by Resignation!', 'Opponent resigned.', FURINA_QUOTES.checkmateWhite[0], true);
      break;
    }

    case 'rematch_offer': {
      playSound('check');
      showActionPrompt('Rematch Requested', 'Opponent requests a rematch duel. Accept?', 'fa-rotate-right').then((acceptRematch) => {
        const remResp = { type: 'rematch_response', accepted: acceptRematch };
        if (state.currentMode === 'online') sendWebRTC(remResp);
        if (state.currentMode === 'offline_tab' && state.broadcastChan) state.broadcastChan.postMessage(remResp);

        if (acceptRematch) {
          executeRematch();
        } else {
          showToast('Rematch request declined.', 'info');
        }
      });
      break;
    }

    case 'rematch_response': {
      if (data.accepted) {
        executeRematch();
        showToast('Rematch accepted!', 'success');
      } else {
        showToast('Rematch declined.', 'warning');
      }
      break;
    }
  }
}

// ============================================================================
// PASS & PLAY, BLUETOOTH & DUAL WINDOW MODES
// ============================================================================

function startOfflinePassPlay(restoredSession = null) {
  state.currentMode = 'offline_local';
  state.isConnected = true;
  state.isGameOver = false;
  state.reviewPly = null;

  updateConnectionPill('connected', 'Pass & Play');

  state.dom.selfName.textContent = 'Player 1 (White)';
  state.dom.selfColorBadge.textContent = 'White';
  state.dom.opponentName.textContent = 'Player 2 (Black)';
  state.dom.opponentColorBadge.textContent = 'Black';
  state.dom.takebackBtnText.textContent = 'Undo';

  if (restoredSession && restoredSession.pgn) {
    state.timePreset = restoredSession.timePreset || state.timePreset;
    state.whiteTime = restoredSession.whiteTime ?? state.timePreset.base;
    state.blackTime = restoredSession.blackTime ?? state.timePreset.base;
    state.game.load_pgn(restoredSession.pgn);
    state.board.position(state.game.fen(), false);
    const hist = state.game.history({ verbose: true });
    if (hist.length > 0) {
      const last = hist[hist.length - 1];
      state.lastMoveSquares = { from: last.from, to: last.to };
    }
    state.board.orientation(state.autoFlipEnabled && state.game.turn() === 'b' ? 'black' : 'white');
    showToast('Resumed previous Pass & Play game!', 'info');
  } else {
    resetClocks();
    state.game.reset();
    state.lastMoveSquares = { from: null, to: null };
    state.board.position('start', true);
    state.board.orientation('white');
    playSound('victory');
    showToast('Local Pass & Play started!', 'success');
  }

  switchSidebarTab('tab-moves');
  setFurinaQuote('gameStart');
  appendChatMessage('System', 'Local Pass & Play mode active.', 'system');
  updateUI();
  reapplyLastMoveHighlights();
}

function getOrCreateDualChannelId() {
  const inputVal = state.dom.dualChannelInput ? state.dom.dualChannelInput.value.trim() : '';
  if (inputVal) {
    state.dualChannelId = inputVal;
    return inputVal;
  }
  const urlParams = new URLSearchParams(window.location.search);
  const urlChan = urlParams.get('channel');
  if (urlChan) {
    state.dualChannelId = urlChan;
    if (state.dom.dualChannelInput) state.dom.dualChannelInput.value = urlChan;
    return urlChan;
  }
  if (!state.dualChannelId) {
    state.dualChannelId = 'fontaine-' + Math.random().toString(36).substring(2, 7);
  }
  if (state.dom.dualChannelInput) state.dom.dualChannelInput.value = state.dualChannelId;
  return state.dualChannelId;
}

function initMultiTabOffline(role) {
  if (!('BroadcastChannel' in window)) {
    showToast('BroadcastChannel not supported in this browser.', 'error');
    return;
  }

  state.currentMode = 'offline_tab';
  state.isConnected = true;
  state.isGameOver = false;
  state.reviewPly = null;

  if (state.broadcastChan) {
    try { state.broadcastChan.close(); } catch (e) {}
  }

  const chanName = getOrCreateDualChannelId();
  state.broadcastChan = new BroadcastChannel(`furina_chess_${chanName}`);
  state.broadcastChan.onmessage = (e) => handleIncomingData(e.data);

  updateConnectionPill('connected', `Dual Window (${role === 'w' ? 'White' : 'Black'})`);

  state.myColor = role;
  state.opponentColor = role === 'w' ? 'b' : 'w';
  state.board.orientation(role === 'w' ? 'white' : 'black');

  state.dom.selfName.textContent = role === 'w' ? 'You (White)' : 'You (Black)';
  state.dom.selfColorBadge.textContent = role === 'w' ? 'White' : 'Black';
  state.dom.opponentName.textContent = role === 'w' ? 'Opponent (Black)' : 'Opponent (White)';
  state.dom.opponentColorBadge.textContent = role === 'w' ? 'Black' : 'White';

  resetClocks();
  state.game.reset();
  state.lastMoveSquares = { from: null, to: null };
  state.board.position('start', true);

  switchSidebarTab('tab-moves');

  if (role === 'w') {
    state.broadcastChan.postMessage({
      type: 'init',
      fen: state.game.fen(),
      timePreset: state.timePreset,
      whiteTime: state.whiteTime,
      blackTime: state.blackTime
    });
  }

  playSound('victory');
  setFurinaQuote('gameStart');
  showToast(`Dual window (${chanName}) started as ${role === 'w' ? 'White' : 'Black'}!`, 'success');
  appendChatMessage('System', `Dual-window channel "${chanName}" active.`, 'system');
  updateUI();
}

function openSecondDualWindow() {
  const chanName = getOrCreateDualChannelId();
  const oppRole = 'b';
  const url = `${window.location.origin}${window.location.pathname}?mode=dual&channel=${encodeURIComponent(chanName)}&role=${oppRole}`;
  initMultiTabOffline('w');
  window.open(url, '_blank');
}

function checkBluetoothSupport() {
  if ('bluetooth' in navigator) {
    state.dom.bluetoothSupportBadge.textContent = 'Supported';
    state.dom.bluetoothSupportBadge.className = 'text-[10px] font-mono px-1.5 rounded bg-emerald-950 text-emerald-300';
    state.dom.bluetoothDesc.textContent = 'Web Bluetooth API is available. Pair a BLE UART smart chessboard.';
  } else {
    state.dom.bluetoothSupportBadge.textContent = 'Not Supported';
    state.dom.bluetoothSupportBadge.className = 'text-[10px] font-mono px-1.5 rounded bg-rose-950 text-rose-300';
    state.dom.bluetoothDesc.textContent = 'Web Bluetooth not supported on this browser engine.';
  }
}

async function requestBluetoothConnection() {
  if (!('bluetooth' in navigator)) {
    showToast('Web Bluetooth not supported in this browser.', 'error');
    return;
  }

  const NORDIC_UART_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
  try {
    showToast('Scanning for BLE devices...', 'info');
    state.bluetoothDevice = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [NORDIC_UART_SERVICE]
    });

    if (state.bluetoothDevice) {
      const server = await state.bluetoothDevice.gatt.connect();
      try {
        await server.getPrimaryService(NORDIC_UART_SERVICE);
        showToast(`Paired BLE UART: ${state.bluetoothDevice.name || 'Smart Board'}`, 'success');
        updateConnectionPill('connected', `BT: ${state.bluetoothDevice.name || 'Board'}`);
        state.isConnected = true;
        updateUI();
      } catch (svcErr) {
        showToast(`Paired "${state.bluetoothDevice.name || 'Device'}", but no chess UART GATT service found. Use Pass & Play.`, 'warning');
      }
    }
  } catch (e) {
    if (e.name !== 'NotFoundError') {
      console.error('Bluetooth error:', e);
      showToast(`Bluetooth pairing failed: ${e.message}`, 'warning');
    }
  }
}

// ============================================================================
// CHAT & GAME MODE SWITCHER
// ============================================================================

function handleSendChat(text) {
  if (!text || !text.trim()) return;
  const cleanText = text.trim();

  if (!state.isConnected) {
    showToast('Connect with opponent to chat!', 'warning');
    return;
  }

  const senderName = state.myColor === 'w' ? 'Furina (White)' : 'Challenger (Black)';
  const packet = { type: 'chat', sender: senderName, text: cleanText };

  if (state.currentMode === 'online') sendWebRTC(packet);
  if (state.currentMode === 'offline_tab' && state.broadcastChan) state.broadcastChan.postMessage(packet);

  appendChatMessage('You', cleanText, 'self');
  playSound('droplet');
  state.dom.chatInput.value = '';
}

function switchGameMode(mode) {
  state.currentMode = mode;
  const { dom } = state;
  dom.panelOnline.classList.add('hidden');
  dom.panelOfflineLocal.classList.add('hidden');
  dom.panelBluetooth.classList.add('hidden');
  dom.panelOfflineTab.classList.add('hidden');

  if (mode === 'online') {
    dom.panelOnline.classList.remove('hidden');
    updateConnectionPill('waiting', 'Ready to Host');
  } else if (mode === 'offline_local') {
    dom.panelOfflineLocal.classList.remove('hidden');
    updateConnectionPill('waiting', 'Pass & Play Ready');
  } else if (mode === 'bluetooth') {
    dom.panelBluetooth.classList.remove('hidden');
    checkBluetoothSupport();
    updateConnectionPill('waiting', 'Bluetooth Ready');
  } else if (mode === 'offline_tab') {
    dom.panelOfflineTab.classList.remove('hidden');
    getOrCreateDualChannelId();
    updateConnectionPill('waiting', 'Dual Window Ready');
  }
}

// ============================================================================
// EVENT BINDINGS & APP BOOTSTRAP
// ============================================================================

function bindEvents() {
  const { dom } = state;

  dom.sidebarTabs.forEach((tab) => {
    tab.addEventListener('click', (e) => {
      switchSidebarTab(e.currentTarget.getAttribute('data-tab'));
    });
  });

  dom.soundSettingsBtn.addEventListener('click', () => switchSidebarTab('tab-settings'));

  dom.modeTabs.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      dom.modeTabs.forEach((b) => b.classList.remove('active'));
      e.currentTarget.classList.add('active');
      switchGameMode(e.currentTarget.getAttribute('data-mode'));
    });
  });

  dom.timerButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      dom.timerButtons.forEach((b) => b.classList.remove('active'));
      e.currentTarget.classList.add('active');
      const base = parseInt(e.currentTarget.getAttribute('data-time'), 10);
      const inc = parseInt(e.currentTarget.getAttribute('data-inc'), 10);
      state.timePreset = { base, inc };
      resetClocks();
      showToast(`Clock set: ${base === 0 ? 'No Clock' : formatTime(base) + (inc ? ' +' + inc + 's' : '')}`, 'info');
    });
  });

  dom.createGameBtn.addEventListener('click', () => initHost(true));

  dom.copyLinkBtn.addEventListener('click', () => {
    const shareUrl = dom.shareLinkInput.value;
    if (!shareUrl || shareUrl.startsWith('Generating')) return;

    navigator.clipboard.writeText(shareUrl).then(() => {
      dom.copyIcon.className = 'fa-solid fa-check text-emerald-400';
      dom.copyBtnText.textContent = 'Copied';
      showToast('Invite link copied!', 'success');
      playSound('droplet');

      setTimeout(() => {
        dom.copyIcon.className = 'fa-solid fa-copy';
        dom.copyBtnText.textContent = 'Copy';
      }, 2200);
    }).catch(() => {
      dom.shareLinkInput.select();
      document.execCommand('copy');
      showToast('Link copied to clipboard!', 'success');
    });
  });

  dom.manualJoinBtn.addEventListener('click', () => {
    const val = extractPeerId(dom.manualJoinInput.value);
    if (!val) {
      showToast('Please enter a valid Peer ID or invite link.', 'warning');
      return;
    }
    state.joinRetryCount = 0;
    initJoiner(val);
  });

  dom.cancelJoinBtn.addEventListener('click', () => {
    window.location.href = window.location.origin + window.location.pathname;
  });

  if (dom.retryJoinBtn) {
    dom.retryJoinBtn.addEventListener('click', () => {
      if (state.targetPeerId) {
        state.joinRetryCount = 0;
        showToast('Retrying connection...', 'info');
        initJoiner(state.targetPeerId);
      }
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (state.peer && state.peer.disconnected && !state.peer.destroyed) {
        state.peer.reconnect();
      }
    }
  });

  dom.showQrBtn.addEventListener('click', () => {
    dom.qrModal.classList.remove('hidden');
    dom.qrModal.classList.add('flex');
  });
  dom.closeQrModalBtn.addEventListener('click', () => {
    dom.qrModal.classList.add('hidden');
    dom.qrModal.classList.remove('flex');
  });

  dom.startPassPlayBtn.addEventListener('click', () => startOfflinePassPlay());
  dom.autoFlipToggle.addEventListener('change', (e) => {
    state.autoFlipEnabled = e.target.checked;
    savePreferences();
  });

  dom.scanBluetoothBtn.addEventListener('click', () => requestBluetoothConnection());
  dom.startBtSimulationBtn.addEventListener('click', () => startOfflinePassPlay());

  if (dom.openDualWindowBtn) {
    dom.openDualWindowBtn.addEventListener('click', () => openSecondDualWindow());
  }
  dom.startBroadcastWhiteBtn.addEventListener('click', () => initMultiTabOffline('w'));
  dom.startBroadcastBlackBtn.addEventListener('click', () => initMultiTabOffline('b'));

  if (dom.liveBoardBtn) {
    dom.liveBoardBtn.addEventListener('click', () => exitHistoryReview());
  }

  dom.takebackBtn.addEventListener('click', () => handleTakebackRequest());
  dom.flipBoardBtn.addEventListener('click', () => {
    state.board.flip();
    reapplyLastMoveHighlights();
  });

  dom.fenCopyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(state.game.fen()).then(() => {
      showToast('FEN copied!', 'success');
      playSound('droplet');
    });
  });

  if (dom.pgnCopyBtn) {
    dom.pgnCopyBtn.addEventListener('click', () => {
      const pgn = state.game.pgn();
      if (!pgn) {
        showToast('No moves to export yet.', 'warning');
        return;
      }
      navigator.clipboard.writeText(pgn).then(() => {
        showToast('PGN copied!', 'success');
        playSound('droplet');
      });
    });
  }

  dom.offerDrawBtn.addEventListener('click', () => {
    if (!state.isConnected || state.isGameOver) return;
    showActionPrompt('Offer Draw?', 'Send a peaceful draw offer to your opponent?', 'fa-handshake').then((ok) => {
      if (!ok) return;
      const packet = { type: 'draw_offer' };
      if (state.currentMode === 'online') sendWebRTC(packet);
      if (state.currentMode === 'offline_tab' && state.broadcastChan) state.broadcastChan.postMessage(packet);
      showToast('Draw offer sent.', 'info');
    });
  });

  dom.resignBtn.addEventListener('click', () => {
    if (!state.isConnected || state.isGameOver) return;
    showActionPrompt('Resign Duel?', 'Are you sure you want to surrender this match?', 'fa-flag').then((ok) => {
      if (!ok) return;
      const packet = { type: 'resign', player: state.myColor };
      if (state.currentMode === 'online') sendWebRTC(packet);
      if (state.currentMode === 'offline_tab' && state.broadcastChan) state.broadcastChan.postMessage(packet);

      state.isGameOver = true;
      stopClock();
      clearGameSession();
      playSound('defeat');
      triggerGameOverModal('You Have Resigned', 'You surrendered the duel.', FURINA_QUOTES.checkmateBlack[1], false);
    });
  });

  dom.navNewGameBtn.addEventListener('click', () => {
    showActionPrompt('Start New Session?', 'Leave the current duel and start fresh?', 'fa-plus').then((ok) => {
      if (!ok) return;
      clearGameSession();
      window.location.href = window.location.origin + window.location.pathname;
    });
  });

  dom.acceptTakebackBtn.addEventListener('click', () => {
    dom.takebackModal.classList.add('hidden');
    dom.takebackModal.classList.remove('flex');

    const plies = state.pendingTakebackPlies || 1;
    const packet = { type: 'takeback_response', accepted: true, plies };
    if (state.currentMode === 'online') sendWebRTC(packet);
    if (state.currentMode === 'offline_tab' && state.broadcastChan) state.broadcastChan.postMessage(packet);

    executeUndo(plies);
    showToast('Takeback granted.', 'success');
  });

  dom.declineTakebackBtn.addEventListener('click', () => {
    dom.takebackModal.classList.add('hidden');
    dom.takebackModal.classList.remove('flex');

    const packet = { type: 'takeback_response', accepted: false };
    if (state.currentMode === 'online') sendWebRTC(packet);
    if (state.currentMode === 'offline_tab' && state.broadcastChan) state.broadcastChan.postMessage(packet);

    showToast('Takeback declined.', 'info');
  });

  if (dom.actionModalAcceptBtn) {
    dom.actionModalAcceptBtn.addEventListener('click', () => closeActionPrompt(true));
  }
  if (dom.actionModalDeclineBtn) {
    dom.actionModalDeclineBtn.addEventListener('click', () => closeActionPrompt(false));
  }

  dom.rematchBtn.addEventListener('click', () => {
    if (state.currentMode === 'offline_local') {
      executeRematch();
      return;
    }
    if (!state.isConnected) {
      showToast('Opponent is not connected.', 'warning');
      return;
    }
    const packet = { type: 'rematch_offer' };
    if (state.currentMode === 'online') sendWebRTC(packet);
    if (state.currentMode === 'offline_tab' && state.broadcastChan) state.broadcastChan.postMessage(packet);
    showToast('Rematch requested...', 'info');
  });

  dom.closeGameOverModalBtn.addEventListener('click', closeGameOverModal);

  document.querySelectorAll('.promotion-piece-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      selectPromotionPiece(e.currentTarget.getAttribute('data-piece'));
    });
  });

  dom.boardThemeSwatches.forEach((swatch) => {
    swatch.addEventListener('click', (e) => {
      setBoardTheme(e.currentTarget.getAttribute('data-theme'));
    });
  });

  dom.animSpeedButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      setAnimationSpeed(e.currentTarget.getAttribute('data-speed'));
    });
  });

  dom.toggleLegalDots.addEventListener('change', (e) => {
    state.showLegalDots = e.target.checked;
    document.body.classList.toggle('hide-legal-dots', !state.showLegalDots);
    savePreferences();
    showToast(`Legal dots: ${state.showLegalDots ? 'On' : 'Off'}`, 'info');
  });

  dom.toggleCoords.addEventListener('change', (e) => {
    state.showCoordinates = e.target.checked;
    document.body.classList.toggle('hide-coords', !state.showCoordinates);
    savePreferences();
    showToast(`Coordinates: ${state.showCoordinates ? 'On' : 'Off'}`, 'info');
  });

  dom.soundStyleButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      dom.soundStyleButtons.forEach((b) => b.classList.remove('active'));
      e.currentTarget.classList.add('active');
      state.soundStyle = e.currentTarget.getAttribute('data-style');
      savePreferences();
      playSound('move');
      showToast(`Sound: ${state.soundStyle.toUpperCase()}`, 'info');
    });
  });

  dom.testSoundBtn.addEventListener('click', () => {
    playSound('move');
    setTimeout(() => playSound('check'), 180);
  });

  dom.sfxVolumeSlider.addEventListener('input', (e) => {
    state.soundVolume = parseInt(e.target.value, 10) / 100;
    dom.sfxVolumeLabel.textContent = `${e.target.value}%`;
    savePreferences();
  });

  dom.musicVolumeSlider.addEventListener('input', (e) => {
    state.musicVolume = parseInt(e.target.value, 10) / 100;
    dom.musicVolumeLabel.textContent = `${e.target.value}%`;
    savePreferences();
  });

  dom.bgMusicToggleBtn.addEventListener('click', () => toggleBackgroundMusic(showToast));
  dom.modalMusicToggleBtn.addEventListener('click', () => toggleBackgroundMusic(showToast));

  if (dom.saveTurnKeyBtn && dom.meteredApiKeyInput) {
    dom.saveTurnKeyBtn.addEventListener('click', () => {
      state.meteredApiKey = dom.meteredApiKeyInput.value.trim();
      savePreferences();
      showToast(state.meteredApiKey ? 'Metered TURN API key saved!' : 'Custom TURN key cleared.', 'success');
    });
  }

  dom.settingsCopyPeerIdBtn.addEventListener('click', () => {
    const peerId = dom.settingsPeerIdInput.value;
    if (!peerId || peerId.startsWith('Not') || peerId.startsWith('Connecting')) {
      showToast('Peer ID is still initializing.', 'warning');
      return;
    }
    navigator.clipboard.writeText(peerId).then(() => {
      showToast('Peer ID copied!', 'success');
      playSound('droplet');
    });
  });

  dom.resetSettingsBtn.addEventListener('click', () => {
    state.showLegalDots = true;
    state.showCoordinates = true;
    state.soundVolume = 0.8;
    state.musicVolume = 0.4;
    state.soundStyle = 'opera';
    state.autoFlipEnabled = true;
    state.meteredApiKey = '';
    setBoardTheme('fontaine', true);
    setAnimationSpeed('normal', true);
    applyPreferencesToUI();
    savePreferences();
    showToast('Settings reset to defaults.', 'info');
  });

  dom.helpModalBtn.addEventListener('click', () => {
    dom.helpModal.classList.remove('hidden');
    dom.helpModal.classList.add('flex');
  });
  dom.closeHelpModalBtn.addEventListener('click', () => {
    dom.helpModal.classList.add('hidden');
    dom.helpModal.classList.remove('flex');
  });
  dom.dismissHelpBtn.addEventListener('click', () => {
    dom.helpModal.classList.add('hidden');
    dom.helpModal.classList.remove('flex');
  });

  dom.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSendChat(dom.chatInput.value);
  });

  document.querySelectorAll('.chat-emote-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      handleSendChat(btn.getAttribute('data-text'));
    });
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.protocol === 'http:')) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('ServiceWorker registration failed:', err);
    });
  }
}

function initApp() {
  cacheDom();
  loadPreferences();
  applyPreferencesToUI();

  setIncomingDataHandler(handleIncomingData);
  setOnSelectPlyCallback(previewMoveAtPly);

  initChess();
  bindEvents();
  setFurinaQuote('welcome');
  resetClocks();
  registerServiceWorker();

  const urlParams = new URLSearchParams(window.location.search);
  const rawJoin = urlParams.get('join');
  const joinId = extractPeerId(rawJoin);
  const modeParam = urlParams.get('mode');
  const roleParam = urlParams.get('role');

  if (joinId) {
    initJoiner(joinId);
  } else if (modeParam === 'dual') {
    state.dom.modeTabs.forEach((b) => b.classList.toggle('active', b.getAttribute('data-mode') === 'offline_tab'));
    switchGameMode('offline_tab');
    initMultiTabOffline(roleParam === 'b' ? 'b' : 'w');
  } else {
    const savedSession = loadGameSession();
    if (savedSession && savedSession.mode === 'offline_local') {
      state.dom.modeTabs.forEach((b) => b.classList.toggle('active', b.getAttribute('data-mode') === 'offline_local'));
      switchGameMode('offline_local');
      startOfflinePassPlay(savedSession);
    } else {
      initHost();
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

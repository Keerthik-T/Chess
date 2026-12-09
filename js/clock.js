// ============================================================================
// DIGITAL CHESS CLOCK & TIMER
// ============================================================================

import { STATUS_MESSAGES, formatTime } from './config.js';
import { state } from './state.js';
import { playSound } from './audio.js';
import { triggerGameOverModal } from './ui.js';

export function resetClocks() {
  stopClock();
  state.whiteTime = state.timePreset.base;
  state.blackTime = state.timePreset.base;
  updateClockDisplay();
}

export function startClock() {
  if (state.timePreset.base === 0) return;
  stopClock();
  state.clockRunning = true;
  state.lastClockTick = Date.now();

  state.clockInterval = setInterval(() => {
    if (!state.clockRunning || state.isGameOver || !state.game) return;
    const now = Date.now();
    const delta = (now - state.lastClockTick) / 1000;
    state.lastClockTick = now;

    const activeColor = state.game.turn();
    if (activeColor === 'w') {
      state.whiteTime = Math.max(0, state.whiteTime - delta);
      if (state.whiteTime <= 0) handleTimeOut('w');
    } else {
      state.blackTime = Math.max(0, state.blackTime - delta);
      if (state.blackTime <= 0) handleTimeOut('b');
    }

    updateClockDisplay();
  }, 100);
}

export function stopClock() {
  state.clockRunning = false;
  if (state.clockInterval) {
    clearInterval(state.clockInterval);
    state.clockInterval = null;
  }
}

export function updateClockDisplay() {
  const { dom } = state;
  if (state.timePreset.base === 0) {
    dom.selfClockTime.textContent = 'Untimed';
    dom.opponentClockTime.textContent = 'Untimed';
    dom.selfClockWrapper.className = 'chess-clock';
    dom.opponentClockWrapper.className = 'chess-clock';
    return;
  }

  const myTimeVal = state.myColor === 'w' ? state.whiteTime : state.blackTime;
  const oppTimeVal = state.myColor === 'w' ? state.blackTime : state.whiteTime;

  dom.selfClockTime.textContent = formatTime(myTimeVal);
  dom.opponentClockTime.textContent = formatTime(oppTimeVal);

  const isMyTurn = state.game ? state.game.turn() === state.myColor : true;
  if (isMyTurn && state.clockRunning) {
    dom.selfClockWrapper.className = 'chess-clock active-clock';
    dom.opponentClockWrapper.className = 'chess-clock';
  } else if (!isMyTurn && state.clockRunning) {
    dom.selfClockWrapper.className = 'chess-clock';
    dom.opponentClockWrapper.className = 'chess-clock active-clock';
  } else {
    dom.selfClockWrapper.className = 'chess-clock';
    dom.opponentClockWrapper.className = 'chess-clock';
  }

  applyLowTimeClasses(dom.selfClockWrapper, myTimeVal);
  applyLowTimeClasses(dom.opponentClockWrapper, oppTimeVal);
}

function applyLowTimeClasses(wrapper, timeSeconds) {
  if (timeSeconds <= 10) {
    wrapper.classList.add('critical-time');
    wrapper.classList.remove('low-time');
  } else if (timeSeconds <= 30) {
    wrapper.classList.add('low-time');
    wrapper.classList.remove('critical-time');
  } else {
    wrapper.classList.remove('low-time', 'critical-time');
  }
}

export function handleTimeOut(flaggedColor) {
  stopClock();
  state.isGameOver = true;
  const winnerColor = flaggedColor === 'w' ? 'b' : 'w';
  const isWinner = winnerColor === state.myColor;

  if (state.currentMode === 'offline_local') {
    const winnerName = winnerColor === 'w' ? 'White' : 'Black';
    playSound('victory');
    triggerGameOverModal(`Time Out! ${winnerName} Wins`, `${flaggedColor === 'w' ? 'White' : 'Black'} flagged.`, STATUS_MESSAGES.timeOut[0], null);
  } else if (isWinner) {
    playSound('victory');
    triggerGameOverModal('Victory on Time!', 'Opponent ran out of time!', STATUS_MESSAGES.timeOut[0], true);
  } else {
    playSound('defeat');
    triggerGameOverModal('Defeat on Time', 'Your clock ran dry.', STATUS_MESSAGES.timeOut[1], false);
  }
}

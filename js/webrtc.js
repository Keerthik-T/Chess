// ============================================================================
// WEBRTC ENGINE (PEERJS WITH STUN, OPTIONAL EPHEMERAL TURN & WATCHDOG)
// ============================================================================

import { DEFAULT_STUN_SERVERS, extractPeerId } from './config.js';
import { state } from './state.js';
import { playSound } from './audio.js';
import { resetClocks, stopClock } from './clock.js';
import {
  showToast,
  setFurinaQuote,
  updateConnectionPill,
  switchSidebarTab,
  updateUI,
  appendChatMessage,
  generateQrToImage
} from './ui.js';

let incomingDataHandler = null;

export function setIncomingDataHandler(fn) {
  incomingDataHandler = fn;
}

export async function resolveIceServers() {
  const apiKey = (state.meteredApiKey || '').trim();
  if (!apiKey) return DEFAULT_STUN_SERVERS;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(
      `https://openrelay.metered.ca/api/v1/turn/credentials?apiKey=${encodeURIComponent(apiKey)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (resp.ok) {
      const turnServers = await resp.json();
      if (Array.isArray(turnServers) && turnServers.length > 0) {
        return [...DEFAULT_STUN_SERVERS, ...turnServers];
      }
    }
  } catch (e) {
    console.warn('Metered TURN fetch failed/timed out, falling back to STUN:', e);
  }
  return DEFAULT_STUN_SERVERS;
}

function buildPeerConfig(iceServers) {
  return {
    debug: 1,
    pingInterval: 5000,
    config: {
      iceServers: iceServers || DEFAULT_STUN_SERVERS
    }
  };
}

export function sendWebRTC(data) {
  if (state.connection && state.connection.open) {
    try {
      state.connection.send(data);
    } catch (e) {
      console.error('WebRTC send error:', e);
    }
  }
}

export function startHeartbeat() {
  stopHeartbeat();
  state.heartbeatInterval = setInterval(() => {
    if (state.connection && state.connection.open) {
      sendWebRTC({ type: 'ping' });
    }
  }, 4000);
}

export function stopHeartbeat() {
  if (state.heartbeatInterval) {
    clearInterval(state.heartbeatInterval);
    state.heartbeatInterval = null;
  }
}

export function clearConnectionTimers() {
  if (state.connectionTimeout) {
    clearTimeout(state.connectionTimeout);
    state.connectionTimeout = null;
  }
  if (state.connectionWatchdog) {
    clearTimeout(state.connectionWatchdog);
    state.connectionWatchdog = null;
  }
}

export function setupConnection(conn) {
  if (!conn) return;
  if (state.connection && state.connection !== conn) {
    try { state.connection.close(); } catch (e) {}
  }
  state.connection = conn;

  // Log ICE state to console and surface network-block failures early
  const watchIce = setInterval(() => {
    const pc = conn.peerConnection;
    if (!pc) return;
    clearInterval(watchIce);
    pc.addEventListener('iceconnectionstatechange', () => {
      console.log('ICE state:', pc.iceConnectionState);
      if (pc.iceConnectionState === 'failed' && !state.isConnected) {
        showToast('P2P route failed (network blocks direct link). Add a TURN key in Settings or tap Retry.', 'error');
      }
    });
  }, 100);
  setTimeout(() => clearInterval(watchIce), 10000);

  let hasOpened = false;
  let fallbackCheck = null;

  function onOpen() {
    if (hasOpened) return;
    hasOpened = true;

    if (fallbackCheck) {
      clearInterval(fallbackCheck);
      fallbackCheck = null;
    }
    clearConnectionTimers();

    state.isConnected = true;
    state.isGameOver = false;

    updateConnectionPill('connected', 'Live (P2P)');
    resetClocks();
    switchSidebarTab('tab-moves');

    if (state.dom.hostStatusMsgText) {
      state.dom.hostStatusMsgText.textContent = 'Opponent connected! Duel in progress.';
    }
    if (state.dom.autoJoinDiagnosticMsg) {
      state.dom.autoJoinDiagnosticMsg.classList.add('hidden');
    }

    if (state.isHost && state.game) {
      sendWebRTC({
        type: 'init',
        fen: state.game.fen(),
        hostColor: 'w',
        timePreset: state.timePreset,
        whiteTime: state.whiteTime,
        blackTime: state.blackTime
      });
    }

    playSound('victory');
    setFurinaQuote('gameStart');
    showToast(
      state.isHost ? 'Challenger connected! White moves first.' : 'Connected to host! White moves first.',
      'success'
    );

    appendChatMessage('System', 'P2P WebRTC data connection established.', 'system');
    updateUI();
    startHeartbeat();
  }

  if (conn.open || (conn.dataChannel && conn.dataChannel.readyState === 'open')) {
    onOpen();
  } else {
    conn.on('open', onOpen);
    if (conn.dataChannel) {
      conn.dataChannel.addEventListener('open', onOpen);
    }
  }

  fallbackCheck = setInterval(() => {
    if (hasOpened) {
      clearInterval(fallbackCheck);
      return;
    }
    if (conn.open || (conn.dataChannel && conn.dataChannel.readyState === 'open')) {
      clearInterval(fallbackCheck);
      onOpen();
    }
  }, 250);

  conn.on('data', (raw) => {
    let data = raw;
    if (typeof raw === 'string') {
      try {
        data = JSON.parse(raw);
      } catch (e) {
        data = raw;
      }
    }
    if (data && data.type === 'ping') {
      sendWebRTC({ type: 'pong' });
      return;
    }
    if (data && data.type === 'pong') {
      return;
    }
    if (incomingDataHandler) incomingDataHandler(data);
  });

  conn.on('close', () => {
    if (fallbackCheck) clearInterval(fallbackCheck);
    clearConnectionTimers();
    state.isConnected = false;
    stopClock();
    stopHeartbeat();
    updateConnectionPill('disconnected', 'Disconnected');
    playSound('defeat');
    setFurinaQuote('disconnect');
    showToast('Opponent disconnected.', 'error');
    appendChatMessage('System', 'Opponent disconnected.', 'system');
    updateUI();
  });

  conn.on('error', (err) => {
    console.error('DataConnection error:', err);
    if (fallbackCheck) clearInterval(fallbackCheck);
    clearConnectionTimers();
    showToast(`Connection error: ${err.message || err}`, 'error');
  });
}

export async function initHost(regenerate = false) {
  state.isHost = true;
  state.myColor = 'w';
  state.opponentColor = 'b';
  if (state.board) state.board.orientation('white');
  clearConnectionTimers();

  if (state.peer && !state.peer.destroyed && !regenerate) {
    return;
  }

  updateConnectionPill('connecting', 'Generating Signal...');

  if (state.peer && !state.peer.destroyed) {
    state.peer.destroy();
  }

  const iceServers = await resolveIceServers();
  const peerConfig = buildPeerConfig(iceServers);

  try {
    state.peer = new window.Peer(peerConfig);
  } catch (e) {
    console.error('Failed to create Peer with custom config, falling back to default:', e);
    state.peer = new window.Peer();
  }

  state.peer.on('open', (id) => {
    state.myPeerId = id;
    const shareUrl = `${window.location.origin}${window.location.pathname}?join=${encodeURIComponent(id)}`;
    state.dom.shareLinkInput.value = shareUrl;
    state.dom.settingsPeerIdInput.value = id;

    if (state.dom.hostPeerBadge) {
      state.dom.hostPeerBadge.textContent = `ID: ${id.substring(0, 8)}...`;
    }

    generateQrToImage(shareUrl, state.dom.qrImage);
    updateConnectionPill('waiting', 'Ready for Opponent');
    setFurinaQuote('welcome');

    if (state.dom.hostStatusMsgText) {
      state.dom.hostStatusMsgText.textContent = 'Waiting for opponent to open link...';
    }
  });

  state.peer.on('connection', (incomingConn) => {
    updateConnectionPill('connecting', 'Opponent Found...');
    if (state.dom.hostStatusMsgText) {
      state.dom.hostStatusMsgText.textContent = 'Opponent detected! Establishing P2P link...';
    }
    setupConnection(incomingConn);
  });

  state.peer.on('disconnected', () => {
    if (state.peer && !state.peer.destroyed) {
      state.peer.reconnect();
    }
  });

  state.peer.on('error', (err) => {
    console.error('Host Peer Error:', err);
    updateConnectionPill('disconnected', 'Signal Error');
    showToast(`Peer signal error: ${err.type || err.message}`, 'error');
  });
}

export async function initJoiner(hostPeerId) {
  const cleanHostId = extractPeerId(hostPeerId);
  if (!cleanHostId) {
    showToast('Invalid host connection ID.', 'error');
    return;
  }

  clearConnectionTimers();

  state.isHost = false;
  state.myColor = 'b';
  state.opponentColor = 'w';
  state.targetPeerId = cleanHostId;

  if (state.board) state.board.orientation('black');

  state.dom.selfName.textContent = 'You (Black)';
  state.dom.selfColorBadge.textContent = 'Black';
  state.dom.selfAvatar.innerHTML = '<i class="fa-solid fa-chess-knight"></i>';

  state.dom.opponentName.textContent = 'Host (White)';
  state.dom.opponentColorBadge.textContent = 'White';
  state.dom.opponentAvatar.innerHTML = '<i class="fa-solid fa-crown text-gold-400"></i>';

  if (state.dom.hostLinkBox) state.dom.hostLinkBox.classList.add('hidden');
  state.dom.joinDefaultContent.classList.add('hidden');
  state.dom.autoJoinState.classList.remove('hidden');
  state.dom.autoJoinHostText.textContent = `Host ID: ${cleanHostId.substring(0, 16)}...`;

  if (state.dom.autoJoinDiagnosticMsg) {
    state.dom.autoJoinDiagnosticMsg.classList.add('hidden');
    state.dom.autoJoinDiagnosticMsg.textContent = '';
  }
  if (state.dom.autoJoinStatusTitle) {
    state.dom.autoJoinStatusTitle.textContent = 'Connecting to Host Stage...';
  }
  if (state.dom.autoJoinSpinner) {
    state.dom.autoJoinSpinner.className = 'fa-solid fa-spinner fa-spin text-hydro-400';
  }

  updateConnectionPill('connecting', 'Connecting...');
  showToast('Connecting to Host Stage...', 'info');

  state.connectionWatchdog = setTimeout(() => {
    if (!state.isConnected) {
      updateConnectionPill('connecting', 'Exchanging ICE...');
      if (state.dom.autoJoinDiagnosticMsg) {
        state.dom.autoJoinDiagnosticMsg.textContent = 'Establishing WebRTC data channel across network routers...';
        state.dom.autoJoinDiagnosticMsg.classList.remove('hidden');
      }
    }
  }, 6000);

  state.connectionTimeout = setTimeout(() => {
    if (!state.isConnected) {
      if (state.joinRetryCount < 1) {
        state.joinRetryCount++;
        showToast('Connection taking longer than usual. Auto-retrying...', 'warning');
        updateConnectionPill('connecting', 'Auto-Retrying...');
        if (state.dom.autoJoinDiagnosticMsg) {
          state.dom.autoJoinDiagnosticMsg.textContent = 'Initial handshake stalled. Retrying ICE connection with host...';
          state.dom.autoJoinDiagnosticMsg.classList.remove('hidden');
        }
        initJoiner(cleanHostId);
        return;
      }

      updateConnectionPill('disconnected', 'Connection Stalled');
      if (state.dom.autoJoinSpinner) {
        state.dom.autoJoinSpinner.className = 'fa-solid fa-triangle-exclamation text-amber-400';
      }
      if (state.dom.autoJoinDiagnosticMsg) {
        state.dom.autoJoinDiagnosticMsg.textContent =
          'Connection stalled. Ensure the Host keeps their tab open. On strict mobile/corporate NATs, add a free Metered TURN key in Settings.';
        state.dom.autoJoinDiagnosticMsg.classList.remove('hidden');
      }
      if (state.dom.autoJoinStatusTitle) {
        state.dom.autoJoinStatusTitle.textContent = 'Connection Stalled';
      }
      showToast('Connection stalled. Tap Retry or verify Host link.', 'warning');
    }
  }, 15000);

  if (state.peer && !state.peer.destroyed) {
    state.peer.destroy();
  }

  const iceServers = await resolveIceServers();
  const peerConfig = buildPeerConfig(iceServers);

  try {
    state.peer = new window.Peer(peerConfig);
  } catch (e) {
    console.error('Failed to create Peer with custom config, falling back to default:', e);
    state.peer = new window.Peer();
  }

  state.peer.on('open', (myId) => {
    state.myPeerId = myId;
    state.dom.settingsPeerIdInput.value = myId;

    if (state.dom.autoJoinStatusTitle) {
      state.dom.autoJoinStatusTitle.textContent = 'Signaling Host... Handshake in progress.';
    }

    const conn = state.peer.connect(cleanHostId, {
      reliable: true,
      serialization: 'json'
    });
    setupConnection(conn);
  });

  state.peer.on('disconnected', () => {
    if (state.peer && !state.peer.destroyed) {
      state.peer.reconnect();
    }
  });

  state.peer.on('error', (err) => {
    clearConnectionTimers();
    console.error('Joiner Peer Error:', err);
    updateConnectionPill('disconnected', 'Connection Failed');
    if (state.dom.autoJoinSpinner) {
      state.dom.autoJoinSpinner.className = 'fa-solid fa-circle-exclamation text-rose-400';
    }
    if (state.dom.autoJoinStatusTitle) {
      state.dom.autoJoinStatusTitle.textContent = 'Connection Failed';
    }
    if (err.type === 'peer-unavailable') {
      if (state.dom.autoJoinDiagnosticMsg) {
        state.dom.autoJoinDiagnosticMsg.textContent = 'Host not found. The host may have refreshed their page or the invite link expired.';
        state.dom.autoJoinDiagnosticMsg.classList.remove('hidden');
      }
      showToast('Host not found. Ask Host for their newest invite link.', 'error');
    } else {
      if (state.dom.autoJoinDiagnosticMsg) {
        state.dom.autoJoinDiagnosticMsg.textContent = `Signaling error (${err.type || err.message}). Tap Retry to reconnect.`;
        state.dom.autoJoinDiagnosticMsg.classList.remove('hidden');
      }
      showToast(`Connection error: ${err.type || err.message}`, 'error');
    }
  });
}

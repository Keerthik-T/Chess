// ============================================================================
// CONFIGURATION, CONSTANTS & PURE HELPERS
// ============================================================================

export const STORAGE_PREFS_KEY = 'peerchess_prefs_v1';
export const STORAGE_SESSION_KEY = 'peerchess_session_v1';

export const DEFAULT_STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.services.mozilla.com' }
];

export const STATUS_MESSAGES = {
  welcome: [
    'Share your invite link or choose an offline mode to start a match.',
    'Peer-to-peer connection ready. Invite an opponent to play.'
  ],
  gameStart: [
    'Match started. White makes the opening move.',
    'Board is set. Good luck to both players.'
  ],
  yourTurn: [
    'Your turn. Drag or tap a piece to move.',
    'It is your move.'
  ],
  opponentTurn: [
    'Opponent is thinking...',
    'Waiting for opponent to move.'
  ],
  check: [
    'Check â€” the king is under attack.',
    'Check! Defend the king.'
  ],
  checkmateWhite: [
    'Checkmate. White wins the match.',
    'Game over â€” decisive checkmate by White.'
  ],
  checkmateBlack: [
    'Checkmate. Black wins the match.',
    'Game over â€” decisive checkmate by Black.'
  ],
  timeOut: [
    'Time expired. Match decided on the clock.',
    'Flag fall â€” out of time.'
  ],
  draw: [
    'Match concluded in a draw.',
    'Game drawn â€” balanced position.'
  ],
  disconnect: [
    'Peer connection closed. Opponent disconnected.',
    'Connection lost â€” waiting for opponent.'
  ]
};

export const BOARD_THEMES = {
  slate: { light: '#ebecd0', dark: '#2c4d6f', name: 'Slate Blue' },
  green: { light: '#ebecd0', dark: '#739552', name: 'Classic Green' },
  obsidian: { light: '#e5e7eb', dark: '#374151', name: 'Obsidian' },
  ocean: { light: '#dbeafe', dark: '#1e3a8a', name: 'Deep Navy' }
};

export function extractPeerId(input) {
  if (!input) return '';
  const str = input.trim();
  try {
    if (str.includes('?join=') || str.includes('&join=')) {
      const url = new URL(str, window.location.origin);
      return url.searchParams.get('join') || str;
    }
  } catch (e) {
    const match = str.match(/[?&]join=([^&#\s]+)/);
    if (match) return decodeURIComponent(match[1]);
  }
  return str;
}

export function escapeHTML(str) {
  return String(str).replace(/[&<>'"]/g, (tag) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[tag] || tag));
}

export function formatTime(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

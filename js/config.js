// ============================================================================
// CONFIGURATION, CONSTANTS & PURE HELPERS
// ============================================================================

export const STORAGE_PREFS_KEY = 'furina_chess_prefs_v1';
export const STORAGE_SESSION_KEY = 'furina_chess_session_v1';

export const DEFAULT_STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.services.mozilla.com' }
];

export const FURINA_QUOTES = {
  welcome: [
    '"The curtains are drawn! Let us see what drama you can orchestrate upon the 64 squares."',
    '"Step into the spotlight of the Opéra Épiclesse! Play with conviction, or suffer the verdict!"',
    '"A duel of supreme intellect! The Court of Fontaine awaits your grand performance."'
  ],
  gameStart: [
    '"Let the performance commence! Dual sovereigns clash upon the waters of Fontaine."',
    '"The stage is bathed in light. Make your opening gambit memorable!"'
  ],
  yourTurn: [
    '"The spotlight falls upon you. Command the stage with elegance."',
    '"Take your time, yet do not keep the audience waiting too long."'
  ],
  opponentTurn: [
    '"Mademoiselle Crabaletta watches the opponent with intense scrutiny..."',
    '"The opposing sovereign ponders their next manoeuvre in the shadows."'
  ],
  check: [
    '"Order! Order in the Court! The King\'s sovereign position is gravely imperiled!"',
    '"The verdict draws near! Will the monarch evade this judicial strike?"'
  ],
  checkmateWhite: [
    '"The curtains descend! White has rendered the definitive judgment! Magnificent!"',
    '"Encore! Encore! A masterpiece of strategy concludes in triumphant checkmate!"'
  ],
  checkmateBlack: [
    '"Astonishing! Black delivers the fateful coup de grâce upon the grand stage!"',
    '"A dramatic inversion of fortune! Black seizes the final acclaim!"'
  ],
  timeOut: [
    '"The sands of Fontaine have elapsed! The chronometer tolls for the fallen monarch!"',
    '"Time itself renders the final judgment! A tragic fall of the flag!"'
  ],
  draw: [
    '"An exquisite impasse! The scales of Fontaine balance in absolute harmony."',
    '"Neither king yields! The court records an honorable, dramatic draw."'
  ],
  disconnect: [
    '"The mystical hydro resonance has fractured! The challenger vanished into thin air."',
    '"A sudden departure from the stage! The performance hangs suspended."'
  ]
};

export const BOARD_THEMES = {
  fontaine: { light: '#ebecd0', dark: '#2c4d6f', name: 'Fontaine Slate' },
  green: { light: '#ebecd0', dark: '#739552', name: 'Classic Green' },
  obsidian: { light: '#e5e7eb', dark: '#374151', name: 'Obsidian Charcoal' },
  ocean: { light: '#dbeafe', dark: '#1e3a8a', name: 'Royal Azure' }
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

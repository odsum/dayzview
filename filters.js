// Socket-level filters. Edit, reload the extension, reload the room.
// They decide what reaches the custom UI; user/join/quit state is always tracked.
(() => {
  const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };

  // Game masters and the command prefix are also editable in the side panel (Game settings) and remembered here.
  const savedMasters = read('dayzview.gameMasters');
  const gameMasters = savedMasters == null ? ['cocaine_model']
    : [...new Set(savedMasters.split(/[,\n]/).map((name) => name.trim()).filter(Boolean))];
  const gamePrefix = (read('dayzview.gamePrefix') || '?').trim() || '?';

  window.__SUI_FILTERS = {
    hideTypes: [],          // e.g. ['sysmsg'] to drop whole message types from the chat view
    blockUsers: [],         // nicks, usernames or handles whose messages are hidden
    onlyUsers: null,        // e.g. ['alice'] shows only these people (null = everyone)
    textExcludes: [],       // hide chat lines containing any of these (case-insensitive)
    textIncludes: null,     // e.g. ['#news'] shows only lines containing one of these
    hideQuestionMarkMessages: true,     // hide lines that start with the game prefix (the cards replace them)
    gameMasters,                        // usernames/nicks/handles whose emoji-first replies are game events
    gamePrefix,
    hideGameMasterEmojiMessages: true,  // hide those game-master replies (the cards replace them)
    hideRoomEvents: false,  // true hides the join / exit / broadcast cards
    voiceThreshold: 0.02,   // mic level that counts as speaking; raise it if the glow triggers on noise
    // Who floats to the front (cams and member list). s = {minutes, camSec, msgs, speakSec, nick, handle}; higher = earlier.
    // 1 point per minute on cam, 1 point per second of voice, and 2 points per chat message.
    rank: (s) => s.camSec / 60 + s.speakSec + 2 * s.msgs,
    // How far ahead someone must be (as a fraction of the person above them) before they move up. Higher = calmer tiles.
    rankMargin: 0.2,
    // Full control: return false to hide, or a modified object. m is the parsed frame, who is the sender's name.
    custom: (m, who) => m,
  };
})();

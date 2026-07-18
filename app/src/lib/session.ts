import { nanoid } from 'nanoid';

const SESSION_KEY = 'cheese-thief:session-id';
const NAME_KEY = 'cheese-thief:player-name';
const ROOM_KEY = 'cheese-thief:active-room';

export function getSessionId(): string {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = nanoid(12);
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function getSavedName(): string {
  return localStorage.getItem(NAME_KEY) ?? '';
}

export function saveName(name: string) {
  localStorage.setItem(NAME_KEY, name);
}

export function getSavedRoomCode(): string | null {
  return localStorage.getItem(ROOM_KEY);
}

export function saveRoomCode(roomCode: string) {
  localStorage.setItem(ROOM_KEY, roomCode);
}

export function clearSavedRoom() {
  localStorage.removeItem(ROOM_KEY);
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no O/0/I/1

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

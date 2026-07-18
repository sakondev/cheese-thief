// Message protocol shared between /party (server) and /app (client).
// Kept as a duplicated file in both packages since they deploy independently
// (Netlify static site + Cloudflare Worker) and neither needs the other's
// build tooling. Keep the two copies in sync by hand.

export type Phase =
  | 'lobby'
  | 'night'
  | 'accomplice-select'
  | 'discussion'
  | 'voting'
  | 'reveal';

export interface PublicPlayer {
  id: string;
  name: string;
  connected: boolean;
  isHost: boolean;
}

export interface RoomConfig {
  accompliceCount: number;
}

/** Night phase has 6 wake slots the host (moderator) calls out in order. */
export const WAKE_SLOT_COUNT = 6;
export const WAKE_SLOT_NAMES = ['ตี 1', 'ตี 2', 'ตี 3', 'ตี 4', 'ตี 5', '6 โมงเช้า'];

export interface RoomStateMessage {
  type: 'room-state';
  roomCode: string;
  phase: Phase;
  players: PublicPlayer[];
  hostId: string | null;
  config: RoomConfig;
  roundNumber: number;
  scoreboard: Record<string, number>;
  currentSlot: number; // 0 = night phase not yet started calling slots
  voteCount: number;
  discussionEndsAt: number | null;
}

/** Sent once per round, right as the night phase begins: your own secret
 * wake time, like being dealt a card. */
export interface YourWakeSlotMessage {
  type: 'your-wake-slot';
  slot: number;
}

/** Sent to a player when the host calls the slot that matches their own
 * assigned wake time -- what they "see" upon opening their eyes. */
export interface NightSlotResultMessage {
  type: 'night-slot-result';
  slot: number;
  isThief: boolean;
  wokeAlone: boolean;
  canPeek: boolean;
  companionNames: string[];
  sawThiefName: string | null;
}

export interface PeekResultMessage {
  type: 'peek-result';
  slot: number;
  targetName: string;
  targetSlot: number;
}

export interface AccompliceSelectPromptMessage {
  type: 'accomplice-select-prompt';
  candidates: PublicPlayer[];
  requiredCount: number;
}

export interface AccompliceRevealMessage {
  type: 'accomplice-reveal';
  thiefName: string;
  fellowAccompliceNames: string[];
}

export interface RevealMessage {
  type: 'reveal';
  thiefId: string;
  accompliceIds: string[];
  votes: Record<string, string>; // voterId -> suspectId
  accusedId: string | null;
  outcome: 'mice-win' | 'thief-win';
  scoreboard: Record<string, number>;
}

export interface ErrorMessage {
  type: 'error';
  message: string;
}

export type ServerMessage =
  | RoomStateMessage
  | YourWakeSlotMessage
  | NightSlotResultMessage
  | PeekResultMessage
  | AccompliceSelectPromptMessage
  | AccompliceRevealMessage
  | RevealMessage
  | ErrorMessage;

export interface JoinMessage {
  type: 'join';
  sessionId: string;
  name: string;
}

export interface StartGameMessage {
  type: 'start-game';
}

/** Host-only: advances the moderator-paced night phase to the next wake
 * slot (or into accomplice-select once slot 6 has been called). */
export interface ModNextSlotMessage {
  type: 'mod-next-slot';
}

/** Sent by the lone occupant of the currently-called slot to check one
 * other player's assigned wake time. */
export interface PeekPlayerMessage {
  type: 'peek-player';
  targetId: string;
}

export interface SelectAccomplicesMessage {
  type: 'select-accomplices';
  playerIds: string[];
}

export interface CastVoteMessage {
  type: 'cast-vote';
  suspectId: string;
}

export interface PlayAgainMessage {
  type: 'play-again';
}

/** Host-only: aborts the current round immediately, back to lobby, no
 * reveal and no scoring. */
export interface EndGameMessage {
  type: 'end-game';
}

export type ClientMessage =
  | JoinMessage
  | StartGameMessage
  | ModNextSlotMessage
  | PeekPlayerMessage
  | SelectAccomplicesMessage
  | CastVoteMessage
  | PlayAgainMessage
  | EndGameMessage;

export const DISCUSSION_SECONDS = 180;

export function requiredAccompliceCount(playerCount: number): number {
  return playerCount <= 4 ? 1 : 2;
}

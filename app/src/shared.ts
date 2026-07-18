// Message protocol shared between /party (server) and /app (client).
// Kept as a duplicated file in both packages since they deploy independently
// (Netlify static site + PartyKit/Cloudflare) and neither needs the other's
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

export interface RoomStateMessage {
  type: 'room-state';
  roomCode: string;
  phase: Phase;
  players: PublicPlayer[];
  hostId: string | null;
  config: RoomConfig;
  roundNumber: number;
  scoreboard: Record<string, number>;
  nightAckCount: number;
  voteCount: number;
  discussionEndsAt: number | null;
}

export interface YourNightResultMessage {
  type: 'your-night-result';
  result: 'thief' | 'cheese-present' | 'cheese-stolen';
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
  | YourNightResultMessage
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

export interface NightAckMessage {
  type: 'night-ack';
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

export type ClientMessage =
  | JoinMessage
  | StartGameMessage
  | NightAckMessage
  | SelectAccomplicesMessage
  | CastVoteMessage
  | PlayAgainMessage;

export const DISCUSSION_SECONDS = 180;

export function requiredAccompliceCount(playerCount: number): number {
  return playerCount <= 4 ? 1 : 2;
}

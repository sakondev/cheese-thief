import type { Phase, RoomConfig } from '../shared';

export interface PlayerInternal {
  id: string; // sessionId, stable across reconnects
  name: string;
  connId: string | null; // current live connection id, null if disconnected
  isHost: boolean;
}

export class RoomState {
  players = new Map<string, PlayerInternal>();
  hostId: string | null = null;
  phase: Phase = 'lobby';
  roundNumber = 0;
  scoreboard = new Map<string, number>();

  // Per-round secret state
  thiefId: string | null = null;
  accompliceIds: string[] = [];
  wakeSlots = new Map<string, number>(); // playerId -> 1..6
  currentSlot = 0; // 0 = night phase not yet started calling slots
  peeksUsedBySlot = new Set<number>();
  votes = new Map<string, string>();
  discussionEndsAt: number | null = null;

  config: RoomConfig = { accompliceCount: 1 };

  resetRound() {
    this.thiefId = null;
    this.accompliceIds = [];
    this.wakeSlots = new Map();
    this.currentSlot = 0;
    this.peeksUsedBySlot = new Set();
    this.votes = new Map();
    this.discussionEndsAt = null;
  }
}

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
  order: string[] = [];
  thiefId: string | null = null;
  accompliceIds: string[] = [];
  nightAcks = new Set<string>();
  votes = new Map<string, string>();
  discussionEndsAt: number | null = null;

  config: RoomConfig = { accompliceCount: 1 };

  resetRound() {
    this.order = [];
    this.thiefId = null;
    this.accompliceIds = [];
    this.nightAcks.clear();
    this.votes.clear();
    this.discussionEndsAt = null;
  }
}

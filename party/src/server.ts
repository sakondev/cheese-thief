import { Server, routePartykitRequest, type Connection } from 'partyserver';
import { RoomState, type PlayerInternal } from './game/state';
import { startNewRound, computeSlotOutcomes, tallyVotes, applyRoundResult } from './game/roles';
import {
  type ClientMessage,
  type ServerMessage,
  type PublicPlayer,
  DISCUSSION_SECONDS,
  WAKE_SLOT_COUNT,
} from './shared';

const MAX_PLAYERS = 12;

interface Env {
  CheeseThiefServer: DurableObjectNamespace<CheeseThiefServer>;
  [key: string]: unknown;
}

export class CheeseThiefServer extends Server<Env> {
  room = new RoomState();
  // sessionId -> connection id, mirrors PlayerInternal.connId but lets us
  // find a player by live connection quickly on disconnect.
  connToSession = new Map<string, string>();
  discussionTimer: ReturnType<typeof setTimeout> | null = null;

  onConnect(conn: Connection) {
    // Player identity arrives via the 'join' message, not at socket-open
    // time, so we can map reconnects to the same sessionId.
    conn.send(JSON.stringify(this.roomStateMessage()));
  }

  onClose(conn: Connection) {
    const sessionId = this.connToSession.get(conn.id);
    if (!sessionId) return;
    this.connToSession.delete(conn.id);
    const player = this.room.players.get(sessionId);
    if (player) {
      player.connId = null;
      this.broadcastRoomState();
    }
  }

  onMessage(sender: Connection, raw: string) {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    switch (msg.type) {
      case 'join':
        return this.handleJoin(sender, msg.sessionId, msg.name);
      case 'start-game':
        return this.handleStartGame(sender);
      case 'mod-next-slot':
        return this.handleModNextSlot(sender);
      case 'peek-player':
        return this.handlePeekPlayer(sender, msg.targetId);
      case 'select-accomplices':
        return this.handleSelectAccomplices(sender, msg.playerIds);
      case 'cast-vote':
        return this.handleCastVote(sender, msg.suspectId);
      case 'play-again':
        return this.handlePlayAgain(sender);
      case 'end-game':
        return this.handleEndGame(sender);
    }
  }

  // ---- handlers ----

  private handleJoin(conn: Connection, sessionId: string, name: string) {
    const existing = this.room.players.get(sessionId);
    if (existing) {
      existing.connId = conn.id;
      existing.name = name.trim() || existing.name;
      this.connToSession.set(conn.id, sessionId);
      this.sendPrivateCatchUp(sessionId);
      this.broadcastRoomState();
      return;
    }

    if (this.room.phase !== 'lobby') {
      this.sendError(conn, 'เกมเริ่มไปแล้ว เข้าร่วมรอบใหม่ไม่ได้');
      return;
    }
    if (this.room.players.size >= MAX_PLAYERS) {
      this.sendError(conn, 'ห้องเต็มแล้ว');
      return;
    }

    const isHost = this.room.players.size === 0;
    const player: PlayerInternal = {
      id: sessionId,
      name: name.trim() || 'ผู้เล่นนิรนาม',
      connId: conn.id,
      isHost,
    };
    this.room.players.set(sessionId, player);
    this.connToSession.set(conn.id, sessionId);
    if (isHost) this.room.hostId = sessionId;
    this.broadcastRoomState();
  }

  private handleStartGame(conn: Connection) {
    const sessionId = this.requireSession(conn);
    if (!sessionId || sessionId !== this.room.hostId) return;
    if (this.room.phase !== 'lobby') return;
    if (this.room.players.size < 3) {
      this.sendError(conn, 'ต้องมีผู้เล่นอย่างน้อย 3 คนถึงจะเริ่มได้');
      return;
    }
    this.beginRound();
  }

  /** Shuffles roles and deals wake-time slots. Broadcasts the round-reset
   * room-state BEFORE sending private wake-slot cards, so clients clear
   * their stale per-round state before the fresh card lands (otherwise the
   * room-state's reset would race with, and wipe, the private message). */
  private beginRound() {
    startNewRound(this.room);
    this.broadcastRoomState();
    for (const [id] of this.room.players) {
      this.sendPrivate(id, { type: 'your-wake-slot', slot: this.room.wakeSlots.get(id)! });
    }
  }

  /** Host (moderator) calls the next wake-time slot out loud. Slots 1..6
   * each privately reveal to their occupant(s) what happened; once slot 6
   * has been called, the next call moves into accomplice selection. */
  private handleModNextSlot(conn: Connection) {
    const sessionId = this.requireSession(conn);
    if (!sessionId || sessionId !== this.room.hostId) return;
    if (this.room.phase !== 'night') return;
    if (this.room.currentSlot >= WAKE_SLOT_COUNT) return;

    this.room.currentSlot += 1;
    this.broadcastRoomState();

    if (this.room.currentSlot >= WAKE_SLOT_COUNT) {
      this.beginAccompliceSelect();
      return;
    }

    for (const outcome of computeSlotOutcomes(this.room, this.room.currentSlot)) {
      this.sendPrivate(outcome.playerId, {
        type: 'night-slot-result',
        slot: this.room.currentSlot,
        isThief: outcome.isThief,
        wokeAlone: outcome.wokeAlone,
        canPeek: outcome.canPeek,
        companionNames: outcome.companionNames,
        sawThiefName: outcome.sawThiefName,
      });
    }
  }

  private handlePeekPlayer(conn: Connection, targetId: string) {
    const sessionId = this.requireSession(conn);
    if (!sessionId || this.room.phase !== 'night') return;
    const slot = this.room.currentSlot;
    if (slot < 1 || slot >= WAKE_SLOT_COUNT + 1) return;
    if (this.room.wakeSlots.get(sessionId) !== slot) return;
    if (this.room.peeksUsedBySlot.has(slot)) return;

    const wakersThisSlot = [...this.room.wakeSlots.entries()].filter(([, s]) => s === slot);
    if (wakersThisSlot.length !== 1) return; // only the lone waker may peek
    if (!this.room.players.has(targetId) || targetId === sessionId) return;

    this.room.peeksUsedBySlot.add(slot);
    const targetSlot = this.room.wakeSlots.get(targetId)!;
    this.sendPrivate(sessionId, {
      type: 'peek-result',
      slot,
      targetName: this.room.players.get(targetId)!.name,
      targetSlot,
    });
  }

  private beginAccompliceSelect() {
    this.room.phase = 'accomplice-select';
    const thiefId = this.room.thiefId!;
    const candidates: PublicPlayer[] = [...this.room.players.values()]
      .filter((p) => p.id !== thiefId)
      .map(toPublicPlayer);
    this.sendPrivate(thiefId, {
      type: 'accomplice-select-prompt',
      candidates,
      requiredCount: this.room.config.accompliceCount,
    });
    this.broadcastRoomState();
  }

  private handleSelectAccomplices(conn: Connection, playerIds: string[]) {
    const sessionId = this.requireSession(conn);
    if (!sessionId || sessionId !== this.room.thiefId) return;
    if (this.room.phase !== 'accomplice-select') return;

    const required = this.room.config.accompliceCount;
    const validIds = playerIds.filter(
      (id) => id !== this.room.thiefId && this.room.players.has(id),
    );
    const uniqueIds = [...new Set(validIds)];
    if (uniqueIds.length !== required) {
      this.sendError(conn, `ต้องเลือกสมุนให้ครบ ${required} คน`);
      return;
    }

    this.room.accompliceIds = uniqueIds;
    const thief = this.room.players.get(this.room.thiefId!)!;
    const accompliceNames = uniqueIds.map((id) => this.room.players.get(id)!.name);
    for (const id of uniqueIds) {
      this.sendPrivate(id, {
        type: 'accomplice-reveal',
        thiefName: thief.name,
        fellowAccompliceNames: accompliceNames.filter((_, i) => uniqueIds[i] !== id),
      });
    }
    this.beginDiscussion();
  }

  private beginDiscussion() {
    this.room.phase = 'discussion';
    this.room.discussionEndsAt = Date.now() + DISCUSSION_SECONDS * 1000;
    this.broadcastRoomState();
    if (this.discussionTimer) clearTimeout(this.discussionTimer);
    this.discussionTimer = setTimeout(() => this.beginVoting(), DISCUSSION_SECONDS * 1000);
  }

  private beginVoting() {
    if (this.room.phase !== 'discussion') return;
    this.room.phase = 'voting';
    this.broadcastRoomState();
  }

  private handleCastVote(conn: Connection, suspectId: string) {
    const sessionId = this.requireSession(conn);
    if (!sessionId) return;
    if (this.room.phase !== 'voting') return;
    if (!this.room.players.has(suspectId)) return;

    this.room.votes.set(sessionId, suspectId);
    this.broadcastRoomState();

    const allVoted = [...this.room.players.keys()].every((id) => this.room.votes.has(id));
    if (allVoted) this.finishVotingAndReveal();
  }

  private finishVotingAndReveal() {
    if (this.discussionTimer) {
      clearTimeout(this.discussionTimer);
      this.discussionTimer = null;
    }
    const accusedId = tallyVotes(this.room);
    const outcome = applyRoundResult(this.room, accusedId);
    this.room.phase = 'reveal';

    const message: ServerMessage = {
      type: 'reveal',
      thiefId: this.room.thiefId!,
      accompliceIds: this.room.accompliceIds,
      votes: Object.fromEntries(this.room.votes),
      accusedId,
      outcome,
      scoreboard: Object.fromEntries(this.room.scoreboard),
    };
    this.broadcast(JSON.stringify(message));
    this.broadcastRoomState();
  }

  private handlePlayAgain(conn: Connection) {
    const sessionId = this.requireSession(conn);
    if (!sessionId || sessionId !== this.room.hostId) return;
    if (this.room.phase !== 'reveal') return;
    if (this.room.players.size < 3) {
      this.sendError(conn, 'ต้องมีผู้เล่นอย่างน้อย 3 คนถึงจะเริ่มได้');
      return;
    }
    this.beginRound();
  }

  /** Host aborts the round immediately -- no reveal, no scoring, straight
   * back to the lobby. */
  private handleEndGame(conn: Connection) {
    const sessionId = this.requireSession(conn);
    if (!sessionId || sessionId !== this.room.hostId) return;
    if (this.room.phase === 'lobby') return;
    if (this.discussionTimer) {
      clearTimeout(this.discussionTimer);
      this.discussionTimer = null;
    }
    this.room.phase = 'lobby';
    this.room.resetRound();
    this.broadcastRoomState();
  }

  // ---- helpers ----

  private requireSession(conn: Connection): string | null {
    return this.connToSession.get(conn.id) ?? null;
  }

  private sendPrivateCatchUp(sessionId: string) {
    // On reconnect mid-round, re-send whatever private info this phase
    // implies so a refreshed phone isn't stuck blank.
    if (this.room.phase !== 'night' && this.room.phase !== 'accomplice-select' && this.room.phase !== 'discussion' && this.room.phase !== 'voting') {
      return;
    }

    if (this.room.wakeSlots.has(sessionId)) {
      this.sendPrivate(sessionId, { type: 'your-wake-slot', slot: this.room.wakeSlots.get(sessionId)! });
    }
    const mySlot = this.room.wakeSlots.get(sessionId);
    if (this.room.phase === 'night' && mySlot !== undefined && this.room.currentSlot >= mySlot) {
      const outcome = computeSlotOutcomes(this.room, mySlot).find((o) => o.playerId === sessionId);
      if (outcome) {
        this.sendPrivate(sessionId, {
          type: 'night-slot-result',
          slot: mySlot,
          isThief: outcome.isThief,
          wokeAlone: outcome.wokeAlone,
          canPeek: outcome.canPeek,
          companionNames: outcome.companionNames,
          sawThiefName: outcome.sawThiefName,
        });
      }
    }
    if (this.room.phase === 'accomplice-select' && sessionId === this.room.thiefId) {
      const candidates = [...this.room.players.values()]
        .filter((p) => p.id !== this.room.thiefId)
        .map(toPublicPlayer);
      this.sendPrivate(sessionId, {
        type: 'accomplice-select-prompt',
        candidates,
        requiredCount: this.room.config.accompliceCount,
      });
    }
    if (this.room.accompliceIds.includes(sessionId)) {
      const thief = this.room.players.get(this.room.thiefId!)!;
      const accompliceNames = this.room.accompliceIds.map((id) => this.room.players.get(id)!.name);
      this.sendPrivate(sessionId, {
        type: 'accomplice-reveal',
        thiefName: thief.name,
        fellowAccompliceNames: accompliceNames.filter(
          (_, i) => this.room.accompliceIds[i] !== sessionId,
        ),
      });
    }
  }

  private sendPrivate(sessionId: string, message: ServerMessage) {
    const player = this.room.players.get(sessionId);
    if (!player?.connId) return;
    const conn = this.getConnection(player.connId);
    conn?.send(JSON.stringify(message));
  }

  private sendError(conn: Connection, text: string) {
    const message: ServerMessage = { type: 'error', message: text };
    conn.send(JSON.stringify(message));
  }

  private broadcastRoomState() {
    this.broadcast(JSON.stringify(this.roomStateMessage()));
  }

  private roomStateMessage(): ServerMessage {
    return {
      type: 'room-state',
      roomCode: this.name,
      phase: this.room.phase,
      players: [...this.room.players.values()].map(toPublicPlayer),
      hostId: this.room.hostId,
      config: this.room.config,
      roundNumber: this.room.roundNumber,
      scoreboard: Object.fromEntries(this.room.scoreboard),
      currentSlot: this.room.currentSlot,
      voteCount: this.room.votes.size,
      discussionEndsAt: this.room.discussionEndsAt,
    };
  }
}

function toPublicPlayer(p: PlayerInternal): PublicPlayer {
  return { id: p.id, name: p.name, connected: p.connId !== null, isHost: p.isHost };
}

export default {
  async fetch(request: Request, env: Env) {
    return (
      (await routePartykitRequest(request, env)) ?? new Response('Not found', { status: 404 })
    );
  },
} satisfies ExportedHandler<Env>;

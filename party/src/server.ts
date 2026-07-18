import { Server, routePartykitRequest, type Connection } from 'partyserver';
import { RoomState, type PlayerInternal } from './game/state';
import { startNewRound, nightResultFor, tallyVotes, applyRoundResult } from './game/roles';
import {
  type ClientMessage,
  type ServerMessage,
  type PublicPlayer,
  DISCUSSION_SECONDS,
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
      case 'night-ack':
        return this.handleNightAck(sender);
      case 'select-accomplices':
        return this.handleSelectAccomplices(sender, msg.playerIds);
      case 'cast-vote':
        return this.handleCastVote(sender, msg.suspectId);
      case 'play-again':
        return this.handlePlayAgain(sender);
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

  /** Shuffles roles and starts the night phase. Broadcasts the round-reset
   * room-state BEFORE sending private night results, so clients clear their
   * stale per-round state before the fresh result lands (otherwise the
   * room-state's reset would race with, and wipe, the private message). */
  private beginRound() {
    startNewRound(this.room);
    this.broadcastRoomState();
    for (const [id] of this.room.players) {
      this.sendPrivate(id, {
        type: 'your-night-result',
        result: nightResultFor(this.room, id),
      });
    }
  }

  private handleNightAck(conn: Connection) {
    const sessionId = this.requireSession(conn);
    if (!sessionId || this.room.phase !== 'night') return;
    this.room.nightAcks.add(sessionId);
    this.broadcastRoomState();

    const allAcked = [...this.room.players.keys()].every((id) => this.room.nightAcks.has(id));
    if (allAcked) this.beginAccompliceSelect();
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

  // ---- helpers ----

  private requireSession(conn: Connection): string | null {
    return this.connToSession.get(conn.id) ?? null;
  }

  private sendPrivateCatchUp(sessionId: string) {
    // On reconnect mid-round, re-send whatever private info this phase
    // implies so a refreshed phone isn't stuck blank.
    if (this.room.phase === 'night' || this.room.phase === 'accomplice-select' || this.room.phase === 'discussion' || this.room.phase === 'voting') {
      if (this.room.thiefId) {
        this.sendPrivate(sessionId, {
          type: 'your-night-result',
          result: nightResultFor(this.room, sessionId),
        });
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
      nightAckCount: this.room.nightAcks.size,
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

import type { RoomState } from './state';
import { requiredAccompliceCount, WAKE_SLOT_COUNT } from '../shared';

/** Fisher-Yates shuffle, returns a new array. */
export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Picks the thief and deals every player an independent, secret wake-time
 * slot (1..6). Collisions are expected -- multiple players can share a
 * slot, same as physical wake-time cards. */
export function startNewRound(room: RoomState) {
  room.resetRound();
  room.roundNumber += 1;
  const playerIds = [...room.players.keys()];
  room.thiefId = playerIds[Math.floor(Math.random() * playerIds.length)];
  for (const id of playerIds) {
    room.wakeSlots.set(id, Math.floor(Math.random() * WAKE_SLOT_COUNT) + 1);
  }
  room.config = { accompliceCount: requiredAccompliceCount(playerIds.length) };
  room.phase = 'night';
}

export interface SlotOutcome {
  playerId: string;
  isThief: boolean;
  wokeAlone: boolean;
  canPeek: boolean;
  companionNames: string[];
  sawThiefName: string | null;
}

/** Computes what each player who wakes at `slot` sees upon opening their
 * eyes. A shared slot exposes the thief's identity to their co-wakers --
 * that's the entire "witnessing" mechanic, no physical prop needed since
 * it's relayed privately per-phone rather than observed in the room. */
export function computeSlotOutcomes(room: RoomState, slot: number): SlotOutcome[] {
  const wakers = [...room.wakeSlots.entries()]
    .filter(([, s]) => s === slot)
    .map(([playerId]) => playerId);

  const nameOf = (id: string) => room.players.get(id)?.name ?? '???';
  const wokeAlone = wakers.length === 1;
  const thiefAwake = room.thiefId !== null && wakers.includes(room.thiefId);

  return wakers.map((playerId) => {
    const isThief = playerId === room.thiefId;
    const companionNames = wakers.filter((id) => id !== playerId).map(nameOf);
    const sawThiefName = !isThief && thiefAwake && !wokeAlone ? nameOf(room.thiefId!) : null;
    return {
      playerId,
      isThief,
      wokeAlone,
      canPeek: wokeAlone,
      companionNames,
      sawThiefName,
    };
  });
}

export function tallyVotes(room: RoomState): string | null {
  const counts = new Map<string, number>();
  for (const suspectId of room.votes.values()) {
    counts.set(suspectId, (counts.get(suspectId) ?? 0) + 1);
  }
  let bestId: string | null = null;
  let bestCount = 0;
  let tied = false;
  for (const [id, count] of counts) {
    if (count > bestCount) {
      bestId = id;
      bestCount = count;
      tied = false;
    } else if (count === bestCount) {
      tied = true;
    }
  }
  return tied ? null : bestId;
}

export function applyRoundResult(room: RoomState, accusedId: string | null): 'mice-win' | 'thief-win' {
  const outcome = accusedId === room.thiefId ? 'mice-win' : 'thief-win';
  const winners =
    outcome === 'mice-win'
      ? [...room.players.keys()].filter(
          (id) => id !== room.thiefId && !room.accompliceIds.includes(id),
        )
      : [room.thiefId!, ...room.accompliceIds];
  for (const id of winners) {
    room.scoreboard.set(id, (room.scoreboard.get(id) ?? 0) + 1);
  }
  return outcome;
}

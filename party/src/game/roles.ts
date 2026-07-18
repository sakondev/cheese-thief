import type { RoomState } from './state';
import { requiredAccompliceCount } from '../shared';

/** Fisher-Yates shuffle, returns a new array. */
export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Picks the thief and computes a secret wake order. Thief's position in the
 * order marks the "theft moment": anyone earlier in the order sees the
 * cheese still present, anyone later sees it already stolen. */
export function startNewRound(room: RoomState) {
  room.resetRound();
  room.roundNumber += 1;
  const playerIds = [...room.players.keys()];
  room.order = shuffle(playerIds);
  room.thiefId = room.order[Math.floor(Math.random() * room.order.length)];
  room.config = { accompliceCount: requiredAccompliceCount(playerIds.length) };
  room.phase = 'night';
}

/** Returns this player's private night-phase result. */
export function nightResultFor(
  room: RoomState,
  playerId: string,
): 'thief' | 'cheese-present' | 'cheese-stolen' {
  if (playerId === room.thiefId) return 'thief';
  const thiefIndex = room.order.indexOf(room.thiefId!);
  const playerIndex = room.order.indexOf(playerId);
  return playerIndex < thiefIndex ? 'cheese-present' : 'cheese-stolen';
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

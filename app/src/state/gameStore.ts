import { create } from 'zustand';
import PartySocket from 'partysocket';
import { getSessionId, saveRoomCode, clearSavedRoom } from '../lib/session';
import type {
  ClientMessage,
  ServerMessage,
  Phase,
  PublicPlayer,
  RoomConfig,
  RevealMessage,
} from '../shared';

const PARTYKIT_HOST = import.meta.env.VITE_PARTYKIT_HOST ?? '127.0.0.1:1999';

type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

interface SlotResult {
  slot: number;
  isThief: boolean;
  wokeAlone: boolean;
  canPeek: boolean;
  companionNames: string[];
  sawThiefName: string | null;
}

interface PeekResult {
  slot: number;
  targetName: string;
  targetSlot: number;
}

interface GameStore {
  status: ConnectionStatus;
  errorMessage: string | null;
  roomCode: string | null;
  playerName: string;

  phase: Phase;
  players: PublicPlayer[];
  hostId: string | null;
  config: RoomConfig;
  roundNumber: number;
  scoreboard: Record<string, number>;
  currentSlot: number;
  voteCount: number;
  discussionEndsAt: number | null;

  myWakeSlot: number | null;
  mySlotResult: SlotResult | null;
  peekResult: PeekResult | null;
  accompliceSelectPrompt: { candidates: PublicPlayer[]; requiredCount: number } | null;
  accompliceReveal: { thiefName: string; fellowAccompliceNames: string[] } | null;
  myVote: string | null;
  revealResult: RevealMessage | null;

  socket: PartySocket | null;

  connect: (roomCode: string, name: string) => void;
  disconnect: () => void;
  send: (msg: ClientMessage) => void;
  startGame: () => void;
  callNextSlot: () => void;
  peekPlayer: (targetId: string) => void;
  selectAccomplices: (ids: string[]) => void;
  castVote: (suspectId: string) => void;
  playAgain: () => void;
  endGame: () => void;
}

const initialRoundState = {
  myWakeSlot: null,
  mySlotResult: null,
  peekResult: null,
  accompliceSelectPrompt: null,
  accompliceReveal: null,
  myVote: null,
  revealResult: null,
} as const;

export const useGameStore = create<GameStore>((set, get) => ({
  status: 'idle',
  errorMessage: null,
  roomCode: null,
  playerName: '',

  phase: 'lobby',
  players: [],
  hostId: null,
  config: { accompliceCount: 1 },
  roundNumber: 0,
  scoreboard: {},
  currentSlot: 0,
  voteCount: 0,
  discussionEndsAt: null,

  ...initialRoundState,

  socket: null,

  connect: (roomCode, name) => {
    get().socket?.close();
    const sessionId = getSessionId();
    const socket = new PartySocket({
      host: PARTYKIT_HOST,
      party: 'cheese-thief-server',
      room: roomCode.toUpperCase(),
    });

    socket.addEventListener('open', () => {
      set({ status: 'connected', roomCode: roomCode.toUpperCase(), playerName: name });
      saveRoomCode(roomCode.toUpperCase());
      socket.send(JSON.stringify({ type: 'join', sessionId, name } satisfies ClientMessage));
    });
    socket.addEventListener('close', () => {
      if (get().socket === socket) set({ status: 'idle' });
    });
    socket.addEventListener('error', () => {
      set({ status: 'error', errorMessage: 'เชื่อมต่อห้องไม่ได้ ลองใหม่อีกครั้ง' });
    });
    socket.addEventListener('message', (event: MessageEvent<string>) => {
      handleServerMessage(JSON.parse(event.data), set, get);
    });

    set({ socket, status: 'connecting', errorMessage: null });
  },

  disconnect: () => {
    get().socket?.close();
    clearSavedRoom();
    set({ socket: null, status: 'idle', roomCode: null });
  },

  send: (msg) => {
    get().socket?.send(JSON.stringify(msg));
  },

  startGame: () => get().send({ type: 'start-game' }),
  callNextSlot: () => get().send({ type: 'mod-next-slot' }),
  peekPlayer: (targetId) => get().send({ type: 'peek-player', targetId }),
  selectAccomplices: (ids) => get().send({ type: 'select-accomplices', playerIds: ids }),
  castVote: (suspectId) => {
    set({ myVote: suspectId });
    get().send({ type: 'cast-vote', suspectId });
  },
  playAgain: () => get().send({ type: 'play-again' }),
  endGame: () => get().send({ type: 'end-game' }),
}));

function handleServerMessage(
  msg: ServerMessage,
  set: (partial: Partial<GameStore>) => void,
  get: () => GameStore,
) {
  switch (msg.type) {
    case 'room-state': {
      const isNewRound = msg.roundNumber !== get().roundNumber;
      set({
        phase: msg.phase,
        players: msg.players,
        hostId: msg.hostId,
        config: msg.config,
        roundNumber: msg.roundNumber,
        scoreboard: msg.scoreboard,
        currentSlot: msg.currentSlot,
        voteCount: msg.voteCount,
        discussionEndsAt: msg.discussionEndsAt,
        ...(isNewRound ? initialRoundState : {}),
      });
      return;
    }
    case 'your-wake-slot':
      set({ myWakeSlot: msg.slot });
      return;
    case 'night-slot-result':
      set({
        mySlotResult: {
          slot: msg.slot,
          isThief: msg.isThief,
          wokeAlone: msg.wokeAlone,
          canPeek: msg.canPeek,
          companionNames: msg.companionNames,
          sawThiefName: msg.sawThiefName,
        },
      });
      return;
    case 'peek-result':
      set({ peekResult: { slot: msg.slot, targetName: msg.targetName, targetSlot: msg.targetSlot } });
      return;
    case 'accomplice-select-prompt':
      set({ accompliceSelectPrompt: { candidates: msg.candidates, requiredCount: msg.requiredCount } });
      return;
    case 'accomplice-reveal':
      set({ accompliceReveal: { thiefName: msg.thiefName, fellowAccompliceNames: msg.fellowAccompliceNames } });
      return;
    case 'reveal':
      set({ revealResult: msg });
      return;
    case 'error':
      get().socket?.close();
      clearSavedRoom();
      set({ errorMessage: msg.message, socket: null, status: 'idle', roomCode: null });
      return;
  }
}

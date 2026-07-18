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
  nightAckCount: number;
  voteCount: number;
  discussionEndsAt: number | null;

  myNightResult: 'thief' | 'cheese-present' | 'cheese-stolen' | null;
  nightAcked: boolean;
  accompliceSelectPrompt: { candidates: PublicPlayer[]; requiredCount: number } | null;
  accompliceReveal: { thiefName: string; fellowAccompliceNames: string[] } | null;
  myVote: string | null;
  revealResult: RevealMessage | null;

  socket: PartySocket | null;

  connect: (roomCode: string, name: string) => void;
  disconnect: () => void;
  send: (msg: ClientMessage) => void;
  startGame: () => void;
  ackNight: () => void;
  selectAccomplices: (ids: string[]) => void;
  castVote: (suspectId: string) => void;
  playAgain: () => void;
}

const initialRoundState = {
  myNightResult: null,
  nightAcked: false,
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
  nightAckCount: 0,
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
  ackNight: () => {
    set({ nightAcked: true });
    get().send({ type: 'night-ack' });
  },
  selectAccomplices: (ids) => get().send({ type: 'select-accomplices', playerIds: ids }),
  castVote: (suspectId) => {
    set({ myVote: suspectId });
    get().send({ type: 'cast-vote', suspectId });
  },
  playAgain: () => get().send({ type: 'play-again' }),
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
        nightAckCount: msg.nightAckCount,
        voteCount: msg.voteCount,
        discussionEndsAt: msg.discussionEndsAt,
        ...(isNewRound ? initialRoundState : {}),
      });
      return;
    }
    case 'your-night-result':
      set({ myNightResult: msg.result });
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

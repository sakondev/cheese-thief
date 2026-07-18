import { useEffect, useState } from 'react';
import { useGameStore } from './state/gameStore';
import { getSavedRoomCode, getSavedName } from './lib/session';
import HomeScreen from './screens/HomeScreen';
import CreateRoomScreen from './screens/CreateRoomScreen';
import JoinRoomScreen from './screens/JoinRoomScreen';
import ConnectingScreen from './screens/ConnectingScreen';
import LobbyScreen from './screens/LobbyScreen';
import NightPhaseScreen from './screens/NightPhaseScreen';
import AccompliceSelectScreen from './screens/AccompliceSelectScreen';
import DiscussionScreen from './screens/DiscussionScreen';
import VotingScreen from './screens/VotingScreen';
import RevealScreen from './screens/RevealScreen';
import EndGameControl from './components/EndGameControl';

type EntryMode = 'home' | 'create' | 'join';

export default function App() {
  const status = useGameStore((s) => s.status);
  const phase = useGameStore((s) => s.phase);
  const roomCode = useGameStore((s) => s.roomCode);
  const errorMessage = useGameStore((s) => s.errorMessage);
  const connect = useGameStore((s) => s.connect);
  const [entryMode, setEntryMode] = useState<EntryMode>('home');
  const [prefillRoomCode, setPrefillRoomCode] = useState('');

  // A phone that locks or backgrounds mid-game can drop the WebSocket or
  // even get its tab killed by iOS under memory pressure. On fresh load,
  // rejoin whatever room this device was last in before falling back to
  // the home screen, so a re-open doesn't lose the player's seat.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomFromUrl = params.get('room')?.toUpperCase();
    if (roomFromUrl) {
      setPrefillRoomCode(roomFromUrl);
      setEntryMode('join');
      return;
    }
    const savedRoom = getSavedRoomCode();
    const savedName = getSavedName();
    if (savedRoom && savedName) {
      connect(savedRoom, savedName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isConnecting = status === 'connecting';
  const isConnected = status === 'connected' && !!roomCode;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 py-6">
      {errorMessage && (
        <div className="mb-3 rounded-lg border border-blood-500 bg-blood-600/20 px-4 py-2 text-sm text-parchment-100">
          {errorMessage}
        </div>
      )}

      {isConnecting && <ConnectingScreen />}

      {!isConnecting && !isConnected && entryMode === 'home' && (
        <HomeScreen onCreate={() => setEntryMode('create')} onJoin={() => setEntryMode('join')} />
      )}
      {!isConnecting && !isConnected && entryMode === 'create' && (
        <CreateRoomScreen onBack={() => setEntryMode('home')} />
      )}
      {!isConnecting && !isConnected && entryMode === 'join' && (
        <JoinRoomScreen onBack={() => setEntryMode('home')} initialRoomCode={prefillRoomCode} />
      )}

      {isConnected && phase !== 'lobby' && <EndGameControl />}

      {isConnected && phase === 'lobby' && <LobbyScreen />}
      {isConnected && phase === 'night' && <NightPhaseScreen />}
      {isConnected && phase === 'accomplice-select' && <AccompliceSelectScreen />}
      {isConnected && phase === 'discussion' && <DiscussionScreen />}
      {isConnected && phase === 'voting' && <VotingScreen />}
      {isConnected && phase === 'reveal' && <RevealScreen />}
    </div>
  );
}

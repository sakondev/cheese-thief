import { useEffect, useState } from 'react';
import { useGameStore } from '../state/gameStore';
import { getSessionId } from '../lib/session';

export default function EndGameControl() {
  const hostId = useGameStore((s) => s.hostId);
  const phase = useGameStore((s) => s.phase);
  const endGame = useGameStore((s) => s.endGame);
  const [confirming, setConfirming] = useState(false);
  const isHost = getSessionId() === hostId;

  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), 3000);
    return () => clearTimeout(t);
  }, [confirming]);

  if (!isHost || phase === 'lobby' || phase === 'reveal') return null;

  return (
    <div className="mb-2 flex justify-end">
      <button
        onClick={() => (confirming ? endGame() : setConfirming(true))}
        className="tap-target rounded-lg border border-blood-500/40 px-3 py-1.5 text-xs text-blood-500/80 active:bg-blood-600/20"
      >
        {confirming ? 'แน่ใจ? กดอีกครั้งเพื่อจบเกม' : 'จบเกม (mod)'}
      </button>
    </div>
  );
}

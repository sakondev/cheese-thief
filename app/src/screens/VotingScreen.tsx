import { motion } from 'framer-motion';
import { useGameStore } from '../state/gameStore';
import { getSessionId } from '../lib/session';
import { Card, ScreenTitle } from '../components/ui';

export default function VotingScreen() {
  const players = useGameStore((s) => s.players);
  const voteCount = useGameStore((s) => s.voteCount);
  const myVote = useGameStore((s) => s.myVote);
  const castVote = useGameStore((s) => s.castVote);
  const mySessionId = getSessionId();

  if (myVote) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <div className="text-5xl">🗳️</div>
        <ScreenTitle>โหวตแล้ว</ScreenTitle>
        <p className="text-parchment-200/70">
          รอเพื่อนโหวต ({voteCount} / {players.length})
        </p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-1 flex-col gap-5"
    >
      <div className="text-center">
        <div className="mb-1 text-5xl">🔍</div>
        <ScreenTitle>ใครคือหนูขโมยชีส?</ScreenTitle>
        <p className="text-parchment-200/70">โหวตคนที่คุณสงสัยที่สุด</p>
      </div>

      <Card>
        <ul className="flex flex-col gap-2">
          {players
            .filter((p) => p.id !== mySessionId)
            .map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => castVote(p.id)}
                  className="tap-target w-full rounded-lg border border-noir-700 bg-noir-900 px-4 py-3 text-left text-parchment-100 transition active:border-blood-500 active:bg-blood-600/20"
                >
                  {p.name}
                </button>
              </li>
            ))}
        </ul>
      </Card>
    </motion.div>
  );
}

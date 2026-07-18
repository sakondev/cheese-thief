import { motion } from 'framer-motion';
import { useGameStore } from '../state/gameStore';
import { getSessionId } from '../lib/session';
import { PrimaryButton, Card, ScreenTitle } from '../components/ui';

export default function RevealScreen() {
  const players = useGameStore((s) => s.players);
  const hostId = useGameStore((s) => s.hostId);
  const revealResult = useGameStore((s) => s.revealResult);
  const playAgain = useGameStore((s) => s.playAgain);
  const mySessionId = getSessionId();
  const isHost = mySessionId === hostId;

  if (!revealResult) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-parchment-200/70">กำลังสรุปผล...</p>
      </div>
    );
  }

  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? '???';
  const miceWin = revealResult.outcome === 'mice-win';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-1 flex-col gap-5"
    >
      <div className="text-center">
        <div className="mb-1 text-6xl">{miceWin ? '🎉' : '🧀'}</div>
        <ScreenTitle>{miceWin ? 'หนูหิวโหยชนะ!' : 'หนูขโมยชีสชนะ!'}</ScreenTitle>
        <p className="text-parchment-200/70">
          {revealResult.accusedId
            ? `ที่ประชุมโหวตให้ ${nameOf(revealResult.accusedId)} เป็นผู้ต้องสงสัย`
            : 'โหวตเสมอกัน ไม่มีใครถูกจับได้'}
        </p>
      </div>

      <Card>
        <p className="mb-2 text-sm text-parchment-200/60">เฉลย</p>
        <p className="text-cheese-400">🐀 หนูขโมยชีส: {nameOf(revealResult.thiefId)}</p>
        {revealResult.accompliceIds.length > 0 && (
          <p className="text-cheese-400">
            🤝 สมุน: {revealResult.accompliceIds.map(nameOf).join(', ')}
          </p>
        )}
      </Card>

      <Card>
        <p className="mb-2 text-sm text-parchment-200/60">คะแนนสะสม</p>
        <ul className="flex flex-col gap-1">
          {[...players]
            .sort((a, b) => (revealResult.scoreboard[b.id] ?? 0) - (revealResult.scoreboard[a.id] ?? 0))
            .map((p) => (
              <li key={p.id} className="flex justify-between">
                <span>{p.name}</span>
                <span className="text-cheese-400">{revealResult.scoreboard[p.id] ?? 0}</span>
              </li>
            ))}
        </ul>
      </Card>

      <div className="mt-auto">
        {isHost ? (
          <PrimaryButton onClick={playAgain}>เล่นรอบใหม่</PrimaryButton>
        ) : (
          <p className="text-center text-parchment-200/60">รอโฮสต์เริ่มรอบใหม่...</p>
        )}
      </div>
    </motion.div>
  );
}

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '../state/gameStore';
import { PrimaryButton, Card, ScreenTitle } from '../components/ui';

const RESULT_COPY: Record<string, { emoji: string; title: string; body: string }> = {
  thief: {
    emoji: '🐀',
    title: 'คุณคือหนูขโมยชีส!',
    body: 'คุณแอบขโมยชีสไปเรียบร้อยแล้ว จำไว้ให้ดีว่าใครดูคุณอยู่ตอนนี้ อย่าให้จับได้!',
  },
  'cheese-present': {
    emoji: '🧀',
    title: 'ชีสยังอยู่ครบ',
    body: 'คุณแอบมองดูชีส... ตอนนี้ยังไม่มีอะไรผิดปกติ',
  },
  'cheese-stolen': {
    emoji: '❗',
    title: 'ชีสหายไปแล้ว!',
    body: 'คุณแอบมองดูชีส... แต่มันหายไปแล้ว! มีหนูขโมยแอบลงมือก่อนหน้าคุณ',
  },
};

export default function NightPhaseScreen() {
  const myNightResult = useGameStore((s) => s.myNightResult);
  const nightAcked = useGameStore((s) => s.nightAcked);
  const nightAckCount = useGameStore((s) => s.nightAckCount);
  const players = useGameStore((s) => s.players);
  const ackNight = useGameStore((s) => s.ackNight);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
  }, [myNightResult]);

  useEffect(() => {
    if (!myNightResult) return;
    const t = setTimeout(() => setRevealed(true), 1400);
    return () => clearTimeout(t);
  }, [myNightResult]);

  if (nightAcked) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <div className="text-5xl">🌙</div>
        <ScreenTitle>รอเพื่อนตื่น...</ScreenTitle>
        <p className="text-parchment-200/70">
          {nightAckCount} / {players.length} คนตื่นแล้ว
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <AnimatePresence mode="wait">
        {!revealed ? (
          <motion.div
            key="waiting"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center gap-3"
          >
            <motion.div
              animate={{ rotate: [0, -8, 8, -8, 0] }}
              transition={{ repeat: Infinity, duration: 1.6 }}
              className="text-5xl"
            >
              🌙
            </motion.div>
            <p className="text-parchment-200/70">คืนนี้... ถึงตาคุณตื่นมาดูชีสแล้ว</p>
          </motion.div>
        ) : (
          myNightResult && (
            <motion.div
              key="result"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex w-full flex-col items-center gap-4"
            >
              <Card className="flex w-full flex-col items-center gap-3 py-8">
                <div className="text-6xl">{RESULT_COPY[myNightResult].emoji}</div>
                <ScreenTitle>{RESULT_COPY[myNightResult].title}</ScreenTitle>
                <p className="text-parchment-200/80">{RESULT_COPY[myNightResult].body}</p>
              </Card>
              <PrimaryButton onClick={ackNight}>ตื่นแล้ว พร้อมไปต่อ</PrimaryButton>
            </motion.div>
          )
        )}
      </AnimatePresence>
    </div>
  );
}

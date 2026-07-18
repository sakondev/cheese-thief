import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../state/gameStore';
import { Card, ScreenTitle } from '../components/ui';

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function DiscussionScreen() {
  const discussionEndsAt = useGameStore((s) => s.discussionEndsAt);
  const mySlotResult = useGameStore((s) => s.mySlotResult);
  const accompliceReveal = useGameStore((s) => s.accompliceReveal);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!discussionEndsAt) return;
    const tick = () => setSecondsLeft(Math.max(0, Math.round((discussionEndsAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [discussionEndsAt]);

  const isThief = mySlotResult?.isThief ?? false;
  const isAccomplice = !!accompliceReveal;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-1 flex-col items-center justify-center gap-6 text-center"
    >
      <ScreenTitle>ช่วงพูดคุยสืบสวน</ScreenTitle>
      <div className="font-display text-7xl text-cheese-400 tabular-nums">
        {formatTime(secondsLeft)}
      </div>
      <p className="text-parchment-200/70">คุยกันสดๆ ในวง ใครน่าสงสัยที่สุด?</p>

      {(isThief || isAccomplice) && (
        <Card className="w-full">
          {isThief && (
            <p className="text-cheese-400">
              คุณคือหนูขโมยชีส — บลัฟให้เนียน! สมุนของคุณ:{' '}
              {accompliceReveal ? accompliceReveal.fellowAccompliceNames.join(', ') : ''}
            </p>
          )}
          {isAccomplice && !isThief && (
            <p className="text-cheese-400">
              คุณเป็นสมุนของ {accompliceReveal!.thiefName} — ช่วยกลบเกลื่อนไว้!
            </p>
          )}
        </Card>
      )}
    </motion.div>
  );
}

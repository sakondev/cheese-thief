import { useState } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../state/gameStore';
import { PrimaryButton, Card, ScreenTitle } from '../components/ui';

export default function AccompliceSelectScreen() {
  const prompt = useGameStore((s) => s.accompliceSelectPrompt);
  const selectAccomplices = useGameStore((s) => s.selectAccomplices);
  const [selected, setSelected] = useState<string[]>([]);

  if (!prompt) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <div className="text-5xl">🤫</div>
        <ScreenTitle>รอหนูขโมยชีส...</ScreenTitle>
        <p className="text-parchment-200/70">หนูขโมยชีสกำลังเลือกสมุนอยู่</p>
      </div>
    );
  }

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= prompt!.requiredCount) return prev;
      return [...prev, id];
    });
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-1 flex-col gap-5"
    >
      <div className="text-center">
        <div className="mb-1 text-5xl">🐀</div>
        <ScreenTitle>เลือกสมุน {prompt.requiredCount} คน</ScreenTitle>
        <p className="text-parchment-200/70">เลือกใครก็ได้ให้มาช่วยขโมยชีสของคุณ</p>
      </div>

      <Card>
        <ul className="flex flex-col gap-2">
          {prompt.candidates.map((p) => {
            const isSelected = selected.includes(p.id);
            return (
              <li key={p.id}>
                <button
                  onClick={() => toggle(p.id)}
                  className={`tap-target flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition ${
                    isSelected
                      ? 'border-cheese-500 bg-cheese-500/15 text-cheese-400'
                      : 'border-noir-700 bg-noir-900 text-parchment-100'
                  }`}
                >
                  {p.name}
                  {isSelected && <span>✓</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <PrimaryButton
        onClick={() => selectAccomplices(selected)}
        disabled={selected.length !== prompt.requiredCount}
        className="mt-auto"
      >
        ยืนยันสมุน ({selected.length}/{prompt.requiredCount})
      </PrimaryButton>
    </motion.div>
  );
}

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../state/gameStore';
import { generateRoomCode, getSavedName, saveName } from '../lib/session';
import { PrimaryButton, SecondaryButton, TextInput, ScreenTitle } from '../components/ui';

export default function CreateRoomScreen({ onBack }: { onBack: () => void }) {
  const [name, setName] = useState(getSavedName());
  const connect = useGameStore((s) => s.connect);

  function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed) return;
    saveName(trimmed);
    connect(generateRoomCode(), trimmed);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-1 flex-col justify-center gap-6"
    >
      <ScreenTitle>สร้างห้องใหม่</ScreenTitle>
      <div>
        <label className="mb-2 block text-sm text-parchment-200/70">ชื่อของคุณ</label>
        <TextInput
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="เช่น หนูจ๋า"
          maxLength={20}
          autoFocus
          onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
        />
      </div>
      <div className="flex flex-col gap-3">
        <PrimaryButton onClick={handleCreate} disabled={!name.trim()}>
          สร้างห้อง
        </PrimaryButton>
        <SecondaryButton onClick={onBack}>ย้อนกลับ</SecondaryButton>
      </div>
    </motion.div>
  );
}

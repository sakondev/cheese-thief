import { useState } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../state/gameStore';
import { getSavedName, saveName } from '../lib/session';
import { PrimaryButton, SecondaryButton, TextInput, ScreenTitle } from '../components/ui';

export default function JoinRoomScreen({
  onBack,
  initialRoomCode = '',
}: {
  onBack: () => void;
  initialRoomCode?: string;
}) {
  const [name, setName] = useState(getSavedName());
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const connect = useGameStore((s) => s.connect);

  function handleJoin() {
    const trimmedName = name.trim();
    const trimmedCode = roomCode.trim().toUpperCase();
    if (!trimmedName || !trimmedCode) return;
    saveName(trimmedName);
    connect(trimmedCode, trimmedName);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-1 flex-col justify-center gap-6"
    >
      <ScreenTitle>เข้าร่วมห้อง</ScreenTitle>
      <div>
        <label className="mb-2 block text-sm text-parchment-200/70">รหัสห้อง</label>
        <TextInput
          value={roomCode}
          onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
          placeholder="เช่น A7K3P"
          maxLength={8}
          autoFocus={!initialRoomCode}
          className="text-center font-display tracking-[0.3em]"
        />
      </div>
      <div>
        <label className="mb-2 block text-sm text-parchment-200/70">ชื่อของคุณ</label>
        <TextInput
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="เช่น หนูจ๋า"
          maxLength={20}
          autoFocus={!!initialRoomCode}
          onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
        />
      </div>
      <div className="flex flex-col gap-3">
        <PrimaryButton onClick={handleJoin} disabled={!name.trim() || !roomCode.trim()}>
          เข้าร่วม
        </PrimaryButton>
        <SecondaryButton onClick={onBack}>ย้อนกลับ</SecondaryButton>
      </div>
    </motion.div>
  );
}

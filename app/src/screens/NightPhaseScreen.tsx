import { motion } from 'framer-motion';
import { useGameStore } from '../state/gameStore';
import { getSessionId } from '../lib/session';
import { WAKE_SLOT_NAMES, WAKE_SLOT_COUNT } from '../shared';
import { PrimaryButton, Card, ScreenTitle } from '../components/ui';

function slotName(slot: number): string {
  return slot >= 1 && slot <= WAKE_SLOT_COUNT ? WAKE_SLOT_NAMES[slot - 1] : 'ยังไม่เริ่ม';
}

export default function NightPhaseScreen() {
  const mySessionId = getSessionId();
  const hostId = useGameStore((s) => s.hostId);
  const isHost = mySessionId === hostId;
  const currentSlot = useGameStore((s) => s.currentSlot);
  const callNextSlot = useGameStore((s) => s.callNextSlot);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-1 flex-col gap-4"
    >
      <div className="text-center">
        <p className="text-sm text-parchment-200/60">คืนนี้ ทุกคนหลับตา</p>
        <ScreenTitle>{slotName(currentSlot)}</ScreenTitle>
      </div>

      {isHost && <ModeratorPanel currentSlot={currentSlot} onNext={callNextSlot} />}

      <PersonalNightCard currentSlot={currentSlot} />
    </motion.div>
  );
}

function ModeratorPanel({ currentSlot, onNext }: { currentSlot: number; onNext: () => void }) {
  const script =
    currentSlot === 0
      ? 'พูดว่า: "ทุกคนหลับตาครับ"'
      : `พูดว่า: "คนที่ตื่น${slotName(currentSlot)} ลืมตาขึ้นครับ"`;
  const nextLabel =
    currentSlot === 0
      ? `เริ่ม: ประกาศ ${slotName(1)}`
      : currentSlot >= WAKE_SLOT_COUNT
        ? 'จบคืนนี้ → เข้าสู่ช่วงเลือกสมุน'
        : `ต่อไป: ประกาศ ${slotName(currentSlot + 1)}`;

  return (
    <Card className="border-cheese-500/40 bg-cheese-500/5">
      <p className="mb-1 text-xs uppercase tracking-wide text-cheese-500">คุณคือผู้ดำเนินเกม (Mod)</p>
      <p className="mb-3 text-parchment-100">{script}</p>
      <PrimaryButton onClick={onNext}>{nextLabel}</PrimaryButton>
    </Card>
  );
}

function PersonalNightCard({ currentSlot }: { currentSlot: number }) {
  const myWakeSlot = useGameStore((s) => s.myWakeSlot);
  const mySlotResult = useGameStore((s) => s.mySlotResult);
  const peekResult = useGameStore((s) => s.peekResult);
  const players = useGameStore((s) => s.players);
  const peekPlayer = useGameStore((s) => s.peekPlayer);
  const mySessionId = getSessionId();

  if (myWakeSlot === null) {
    return <p className="text-center text-parchment-200/50">กำลังรอเวลาตื่นของคุณ...</p>;
  }

  const isMyMomentNow = currentSlot === myWakeSlot;
  const hasPassed = currentSlot > myWakeSlot;

  if (!isMyMomentNow && !hasPassed) {
    return (
      <p className="text-center text-parchment-200/50">
        หลับตารอ... คุณจะตื่นตอน {slotName(myWakeSlot)}
      </p>
    );
  }

  if (!mySlotResult) {
    // My slot was called but the reveal hasn't landed yet (rare race) --
    // avoid flashing a blank state.
    return <p className="text-center text-parchment-200/50">ลืมตาขึ้น...</p>;
  }

  const showPeekOption = isMyMomentNow && mySlotResult.canPeek && !peekResult;

  return (
    <Card className="flex flex-col gap-3">
      {!hasPassed && (
        <p className="text-xs uppercase tracking-wide text-cheese-500">ตอนนี้ถึงตาคุณแล้ว</p>
      )}
      <p className="text-parchment-100">{describeOutcome(mySlotResult)}</p>

      {showPeekOption && (
        <div className="flex flex-col gap-2 border-t border-noir-700 pt-3">
          <p className="text-sm text-parchment-200/70">
            คุณตื่นคนเดียว — แอบดูเวลาตื่นของใครอีกคนได้ 1 คน
          </p>
          {players
            .filter((p) => p.id !== mySessionId)
            .map((p) => (
              <button
                key={p.id}
                onClick={() => peekPlayer(p.id)}
                className="tap-target w-full rounded-lg border border-noir-700 bg-noir-900 px-3 py-2 text-left text-parchment-100 active:border-cheese-500"
              >
                {p.name}
              </button>
            ))}
        </div>
      )}

      {peekResult && peekResult.slot === myWakeSlot && (
        <p className="border-t border-noir-700 pt-3 text-cheese-400">
          🔍 {peekResult.targetName} ตื่นตอน {slotName(peekResult.targetSlot)}
        </p>
      )}

      {hasPassed && <p className="text-sm text-parchment-200/50">หลับตาต่อ... รอ mod ไปจนครบ 6 โมงเช้า</p>}
    </Card>
  );
}

function describeOutcome(result: {
  isThief: boolean;
  wokeAlone: boolean;
  companionNames: string[];
  sawThiefName: string | null;
}): string {
  const companions = result.companionNames.join(', ');
  if (result.isThief && result.wokeAlone) {
    return '🐀 คุณคือหนูขโมยชีส! คุณตื่นคนเดียว แอบหยิบชีสไปเงียบๆ ไม่มีใครเห็น';
  }
  if (result.isThief) {
    return `🐀 คุณคือหนูขโมยชีส! คุณตื่นพร้อมกับ ${companions} — พวกเขาเห็นคุณหยิบชีสไปแล้ว ระวังตัวด้วย!`;
  }
  if (result.wokeAlone) {
    return '😴 คุณตื่นคนเดียว ไม่มีใครอื่นตื่นด้วย';
  }
  if (result.sawThiefName) {
    return `😱 คุณตื่นพร้อมกับ ${companions} และเห็น ${result.sawThiefName} หยิบชีสไป! นี่คือหนูขโมยชีสตัวจริง`;
  }
  return `😴 คุณตื่นพร้อมกับ ${companions} ไม่มีอะไรผิดปกติ`;
}

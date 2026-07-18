import { motion } from 'framer-motion';
import { PrimaryButton, SecondaryButton, ScreenTitle } from '../components/ui';

export default function HomeScreen({
  onCreate,
  onJoin,
}: {
  onCreate: () => void;
  onJoin: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-1 flex-col justify-center gap-8"
    >
      <div className="text-center">
        <div className="mb-2 text-6xl">🧀</div>
        <ScreenTitle>หนูขโมยชีส</ScreenTitle>
        <p className="text-parchment-200/80">
          ปาร์ตี้เกมสืบสวนหาตัวขโมย เล่นด้วยมือถือทุกคน ไม่ต้องมีอุปกรณ์อื่น
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <PrimaryButton onClick={onCreate}>สร้างห้องใหม่</PrimaryButton>
        <SecondaryButton onClick={onJoin}>เข้าร่วมห้อง</SecondaryButton>
      </div>
    </motion.div>
  );
}

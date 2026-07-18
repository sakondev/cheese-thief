import { motion } from 'framer-motion';

export default function ConnectingScreen() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 1.2, ease: 'linear' }}
        className="text-5xl"
      >
        🧀
      </motion.div>
      <p className="text-parchment-200/70">กำลังเชื่อมต่อห้อง...</p>
    </div>
  );
}

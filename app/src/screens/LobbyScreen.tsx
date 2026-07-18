import { QRCodeSVG } from 'qrcode.react';
import { motion } from 'framer-motion';
import { useGameStore } from '../state/gameStore';
import { getSessionId } from '../lib/session';
import { PrimaryButton, Card, ScreenTitle } from '../components/ui';

export default function LobbyScreen() {
  const roomCode = useGameStore((s) => s.roomCode);
  const players = useGameStore((s) => s.players);
  const hostId = useGameStore((s) => s.hostId);
  const startGame = useGameStore((s) => s.startGame);
  const disconnect = useGameStore((s) => s.disconnect);
  const mySessionId = getSessionId();
  const isHost = mySessionId === hostId;
  const joinUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
  const canStart = players.length >= 3;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-1 flex-col gap-5"
    >
      <div className="relative text-center">
        <p className="text-sm text-parchment-200/60">ห้องรอผู้เล่น</p>
        <ScreenTitle>{roomCode}</ScreenTitle>
        <button
          onClick={disconnect}
          className="tap-target absolute right-0 top-0 text-xs text-parchment-200/50 underline underline-offset-2"
        >
          ออกจากห้อง
        </button>
      </div>

      <Card className="flex flex-col items-center gap-3">
        <div className="rounded-lg bg-parchment-100 p-3">
          <QRCodeSVG value={joinUrl} size={160} />
        </div>
        <p className="text-center text-sm text-parchment-200/70">
          ให้เพื่อนสแกน QR หรือกรอกรหัส <span className="text-cheese-400">{roomCode}</span>
        </p>
      </Card>

      <Card>
        <p className="mb-3 text-sm text-parchment-200/60">ผู้เล่น ({players.length})</p>
        <ul className="flex flex-col gap-2">
          {players.map((p) => (
            <li key={p.id} className="flex items-center justify-between rounded-lg bg-noir-900 px-3 py-2">
              <span className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${p.connected ? 'bg-mouse-400' : 'bg-noir-700'}`} />
                {p.name}
                {p.id === mySessionId && <span className="text-xs text-parchment-200/50">(คุณ)</span>}
              </span>
              {p.isHost && <span className="text-xs text-cheese-500">โฮสต์</span>}
            </li>
          ))}
        </ul>
      </Card>

      <div className="mt-auto">
        {isHost ? (
          <>
            <PrimaryButton onClick={startGame} disabled={!canStart}>
              เริ่มเกม
            </PrimaryButton>
            {!canStart && (
              <p className="mt-2 text-center text-sm text-parchment-200/50">
                ต้องมีผู้เล่นอย่างน้อย 3 คน
              </p>
            )}
          </>
        ) : (
          <p className="text-center text-parchment-200/60">รอโฮสต์เริ่มเกม...</p>
        )}
      </div>
    </motion.div>
  );
}

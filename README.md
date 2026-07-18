# หนูขโมยชีส (Cheese Thief)

Party game สืบสวนหาหนูขโมยชีส เล่นด้วยมือถือทุกคน ไม่ต้องมีอุปกรณ์จริง ไม่ใช้ฐานข้อมูล

- `app/` — frontend (Vite + React + TypeScript + Tailwind), deploy แบบ static บน Netlify
- `party/` — realtime game server (PartyKit), deploy แยกไปที่ Cloudflare ผ่าน `partykit deploy`
- state ของห้องเกมทั้งหมดอยู่ใน memory ของ PartyKit room เท่านั้น ไม่ persist ที่ไหน — รีเซ็ตเองเมื่อห้องว่างนานพอ

Protocol ระหว่าง client/server อยู่ที่ `party/src/shared.ts` และ `app/src/shared.ts` — สองไฟล์นี้เนื้อหาต้องตรงกันเสมอ (deploy แยกกันคนละที่ เลยไม่ได้ใช้ workspace ร่วม)

## Dev (local)

เปิด 2 terminal:

```bash
cd party && npm install && npm run dev   # http://127.0.0.1:1999
cd app && npm install && npm run dev     # http://localhost:5173
```

`app/.env` ต้องมี `VITE_PARTYKIT_HOST=127.0.0.1:1999` (คัดลอกจาก `.env.example` ให้แล้ว)

## Deploy

**1. Server (PartyKit → Cloudflare, ฟรี):**

```bash
cd party
npx partykit deploy
```

จะได้ host แบบ `cheese-thief.<username>.partykit.dev` — เก็บไว้ใช้ขั้นตอนถัดไป

**2. Frontend (Netlify):**

- เชื่อม repo นี้กับ Netlify (netlify.toml ที่ root ตั้งค่า base/build/publish ให้แล้ว)
- ตั้ง environment variable บน Netlify: `VITE_PARTYKIT_HOST` = host จากขั้นตอนที่ 1 (ไม่ต้องมี `wss://` หรือ `https://` นำหน้า)
- Deploy ได้เลย

ทุกคนเข้าเกมผ่าน URL ของ Netlify บนมือถือตัวเอง ไม่ต้องมีจอกลางหรืออุปกรณ์อื่น

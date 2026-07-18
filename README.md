# หนูขโมยชีส (Cheese Thief)

Party game สืบสวนหาหนูขโมยชีส เล่นด้วยมือถือทุกคน ไม่ต้องมีอุปกรณ์จริง ไม่ใช้ฐานข้อมูล

**Live:** https://cheese-thief-party.netlify.app

- `app/` — frontend (Vite + React + TypeScript + Tailwind), deploy แบบ static บน Netlify
- `party/` — realtime game server ([partyserver](https://github.com/cloudflare/partykit/tree/main/packages/partyserver) บน Cloudflare Workers), deploy ด้วย `wrangler`
- state ของห้องเกมทั้งหมดอยู่ใน memory ของ Durable Object ต่อห้องเท่านั้น ไม่ persist ที่ไหน — รีเซ็ตเองเมื่อห้องว่างนานพอ

> เดิมตั้งใจใช้ PartyKit's hosted platform (`partykit deploy` → `*.partykit.dev`) แต่ตอนนี้ shared domain zone เต็มโควตา custom domain ของ Cloudflare (ปัญหาระดับแพลตฟอร์ม ไม่ใช่ของโปรเจกต์นี้) เลยย้ายมา deploy ตรงบน Cloudflare Workers ด้วย `partyserver` + `wrangler` แทน — ได้ subdomain `*.workers.dev` ฟรีจาก Cloudflare account ของตัวเอง ไม่ติด quota เดียวกัน

Protocol ระหว่าง client/server อยู่ที่ `party/src/shared.ts` และ `app/src/shared.ts` — สองไฟล์นี้เนื้อหาต้องตรงกันเสมอ (deploy แยกกันคนละที่ เลยไม่ได้ใช้ workspace ร่วม)

## Dev (local)

เปิด 2 terminal:

```bash
cd party && npm install --legacy-peer-deps && npm run dev   # http://127.0.0.1:1999
cd app && npm install && npm run dev                        # http://localhost:5173
```

`app/.env` ต้องมี `VITE_PARTYKIT_HOST=127.0.0.1:1999` (คัดลอกจาก `.env.example` ให้แล้ว)

`--legacy-peer-deps` ใช้แก้ conflict ของ `@cloudflare/workers-types` ระหว่าง `partyserver` (ขอ v4) กับ `wrangler` เวอร์ชันล่าสุด (ขอ v5) — เป็นแค่ types package ไม่กระทบ runtime

## Deploy

**1. Server (Cloudflare Workers, ฟรี):**

```bash
cd party
npx wrangler login    # ครั้งแรกเท่านั้น
npx wrangler deploy
```

จะได้ host แบบ `cheese-thief.<your-subdomain>.workers.dev` — เก็บไว้ใช้ขั้นตอนถัดไป

**2. Frontend (Netlify):**

- เชื่อม repo นี้กับ Netlify (netlify.toml ที่ root ตั้งค่า base/build/publish ให้แล้ว) หรือใช้ `netlify-cli`
- ตั้ง environment variable บน Netlify: `VITE_PARTYKIT_HOST` = host จากขั้นตอนที่ 1 (ไม่ต้องมี `wss://` หรือ `https://` นำหน้า)
- Deploy ได้เลย — ต้อง build ใหม่ทุกครั้งที่เปลี่ยน env var เพราะ Vite inline ค่านี้ตอน build

ทุกคนเข้าเกมผ่าน URL ของ Netlify บนมือถือตัวเอง ไม่ต้องมีจอกลางหรืออุปกรณ์อื่น

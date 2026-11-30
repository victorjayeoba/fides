// Renders every narration line with Cartesia into scripts/demo/out/voice/<id>.wav and writes durations.json.
//   web\node_modules\.bin\tsx scripts\demo\voice.ts      (skips lines whose text and voice haven't changed)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SCENES, VOICE } from "./narration";

process.loadEnvFile("D:/hack/hedera/.env");
const key = process.env.CARTESIA_API_KEY;
if (!key) throw new Error("CARTESIA_API_KEY missing from D:/hack/hedera/.env");

const dir = path.join(__dirname, "out", "voice");
mkdirSync(dir, { recursive: true });
const manifestPath = path.join(dir, "durations.json");
const manifest: Record<string, { text: string; voice: string; seconds: number }> = existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, "utf8"))
  : {};

// pcm_s16le mono 44.1 kHz: samples follow the "data" chunk header (its size field may be a streaming placeholder)
const seconds = (wav: Buffer) => (wav.length - (wav.indexOf("data") + 8)) / (44100 * 2);

async function main() {
  for (const scene of SCENES) {
    const file = path.join(dir, `${scene.id}.wav`);
    const prev = manifest[scene.id];
    if (prev?.text === scene.text && prev.voice === VOICE.id && existsSync(file)) continue;
    const res = await fetch("https://api.cartesia.ai/tts/bytes", {
      method: "POST",
      headers: { "X-API-Key": key!, "Cartesia-Version": "2025-04-16", "Content-Type": "application/json" },
      body: JSON.stringify({
        model_id: VOICE.model,
        transcript: scene.text,
        voice: { mode: "id", id: VOICE.id },
        language: "en",
        output_format: { container: "wav", encoding: "pcm_s16le", sample_rate: 44100 },
      }),
    });
    if (!res.ok) throw new Error(`Cartesia ${res.status} for ${scene.id}: ${await res.text()}`);
    const wav = Buffer.from(await res.arrayBuffer());
    writeFileSync(file, wav);
    manifest[scene.id] = { text: scene.text, voice: VOICE.id, seconds: seconds(wav) };
    console.log(`${scene.id}: ${manifest[scene.id].seconds.toFixed(1)} s`);
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  }
  console.log(`total ${Object.values(manifest).reduce((s, m) => s + m.seconds, 0).toFixed(1)} s of narration`);
}

main();

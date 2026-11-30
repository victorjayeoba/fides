// Builds the demo mp4 from record.ts output: timestamped frames → constant 30 fps 1080p H.264 with the logged
// punch-in zooms and fades; voiceover (out/voice/<scene>.wav) under each scene, sound effects (sfx/<kind>*.wav|mp3)
// at the logged cues, music (sfx/music*) ducked under the voice. Missing audio files are skipped.
//   web\node_modules\.bin\tsx scripts\demo\assemble.ts   → notes/video/fides-demo.mp4 (fides-demo-local.mp4 for local runs)
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const OUT = path.join(__dirname, "out");
const SFX = path.join(__dirname, "sfx");
const tl = JSON.parse(readFileSync(path.join(OUT, "timeline.json"), "utf8")) as {
  chain: string;
  end: number;
  scenes: Record<string, number>;
  cues?: { t: number; kind: string }[];
  zooms?: { t: number; d: number; cx: number; cy: number }[];
  frames: { file: string; t: number }[];
};
const dest = path.resolve(__dirname, "../../notes/video", tl.chain === "local" ? "fides-demo-local.mp4" : "fides-demo.mp4");
mkdirSync(path.dirname(dest), { recursive: true });
const END = tl.end.toFixed(2);

// concat demuxer: each frame shown until the next one arrived
const lines: string[] = [];
tl.frames.forEach((f, i) => {
  const next = tl.frames[i + 1]?.t ?? tl.end;
  lines.push(`file 'frames/${f.file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
});
lines.push(`file 'frames/${tl.frames.at(-1)!.file}'`);
writeFileSync(path.join(OUT, "frames.txt"), lines.join("\n"));

// Punch-in zooms: 1.0 → 1.25 over 0.4 s, hold, back out. One envelope per logged zoom; centre switches with it.
const R = 0.4;
const zs = tl.zooms ?? [];
const env = zs.map((z) => `min(clip((it-${z.t})/${R},0,1),clip((${(z.t + z.d).toFixed(3)}-it)/${R},0,1))`);
const zoom = zs.length ? `1+0.25*(${env.join("+")})` : "1";
const centre = (k: "cx" | "cy") =>
  zs.reduceRight((acc, z) => `if(between(it,${(z.t - 0.05).toFixed(3)},${(z.t + z.d + 0.05).toFixed(3)}),${z[k].toFixed(4)},${acc})`, "0.5");
const zp = zs.length
  ? `,zoompan=z='${zoom}':x='max(0,min(iw-iw/zoom,${centre("cx")}*iw-iw/zoom/2))':y='max(0,min(ih-ih/zoom,${centre("cy")}*ih-ih/zoom/2))':d=1:s=1920x1080:fps=30`
  : "";
const fadeOut = Math.max(0, tl.end - 1.2).toFixed(2);
// ponytail: zoompan dropped ~40% of frames here, so zooms are done in-page by record.ts; set FFMPEG_ZOOM=1 to retry.
const video =
  `[0:v]fps=30,scale=1920:1080:flags=lanczos${process.env.FFMPEG_ZOOM ? zp : ""},` +
  `fade=t=in:st=0:d=0.6,fade=t=out:st=${fadeOut}:d=1.2,format=yuv420p[v]`;

// ── audio ──────────────────────────────────────────────────────────────────────────────────────
const inputs: string[] = ["-f", "concat", "-safe", "0", "-i", "frames.txt"];
const graph: string[] = [video];
let n = 1;
const add = (file: string, loop = false) => {
  inputs.push(...(loop ? ["-stream_loop", "-1"] : []), "-i", file);
  return n++;
};
const ms = (t: number) => Math.max(0, Math.round(t * 1000));

const voice = Object.entries(tl.scenes)
  .map(([id, t]) => ({ id, t, file: path.join(OUT, "voice", `${id}.wav`) }))
  .filter((v) => existsSync(v.file));
voice.forEach((v, i) => graph.push(`[${add(v.file)}:a]adelay=${ms(v.t + 0.3)}:all=1[vo${i}]`));

const sfxFiles = existsSync(SFX) ? readdirSync(SFX).filter((f) => /\.(wav|mp3|ogg|flac)$/i.test(f)) : [];
// Exact name first (whoosh.wav, not whoosh-big.wav), then any file starting with the cue kind.
const find = (kind: string) =>
  sfxFiles.find((f) => f.toLowerCase().replace(/\.\w+$/, "") === kind) ?? sfxFiles.find((f) => f.toLowerCase().startsWith(kind));
const events: string[] = [];
const byKind = new Map<string, number[]>();
for (const c of tl.cues ?? []) byKind.set(c.kind, [...(byKind.get(c.kind) ?? []), c.t]);
const LEVEL: Record<string, number> = { tap: 0.3, whoosh: 0.35, "whoosh-big": 0.45, riser: 0.35, pop: 0.4, tick: 0.5 };
for (const [kind, times] of byKind) {
  const file = find(kind);
  if (!file) {
    console.log(`  no sfx for "${kind}" (${times.length} cues) in ${SFX}`);
    continue;
  }
  const i = add(path.join(SFX, file));
  const labels = times.map((_, j) => `[${kind}${j}]`);
  graph.push(`[${i}:a]volume=${LEVEL[kind] ?? 0.6},aresample=48000,asplit=${times.length}${labels.join("")}`);
  times.forEach((t, j) => {
    graph.push(`[${kind}${j}]adelay=${ms(t)}:all=1[e_${kind}${j}]`);
    events.push(`[e_${kind}${j}]`);
  });
}

const buses: string[] = [];
if (voice.length) {
  graph.push(
    `${voice.map((_, i) => `[vo${i}]`).join("")}amix=inputs=${voice.length}:normalize=0,` +
      `loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad,atrim=0:${END},asplit=2[vo][key]`,
  );
  buses.push("[vo]");
}
if (events.length) {
  graph.push(`${events.join("")}amix=inputs=${events.length}:normalize=0,aresample=48000,apad,atrim=0:${END}[sfx]`);
  buses.push("[sfx]");
}
const music = sfxFiles.find((f) => f.toLowerCase().startsWith("music"));
if (music) {
  const i = add(path.join(SFX, music), true);
  graph.push(
    `[${i}:a]atrim=0:${END},loudnorm=I=-30:TP=-6:LRA=11,aresample=48000,` +
      `afade=t=in:d=1.5,afade=t=out:st=${Math.max(0, tl.end - 3).toFixed(2)}:d=3[mus0]`,
  );
  if (voice.length) graph.push(`[mus0][key]sidechaincompress=threshold=0.03:ratio=4:attack=30:release=400[mus]`);
  else graph.push(`[mus0]anull[mus]`);
  buses.push("[mus]");
} else if (voice.length) graph.push(`[key]anullsink`);
if (!music) console.log(`  no music*.wav|mp3 in ${SFX}`);

const hasAudio = buses.length > 0;
if (hasAudio)
  graph.push(
    `${buses.join("")}amix=inputs=${buses.length}:normalize=0,alimiter=limit=0.9,` +
      `afade=t=out:st=${fadeOut}:d=1.2,aresample=48000[a]`,
  );

if (existsSync(path.join(SFX, "CREDITS.md"))) copyFileSync(path.join(SFX, "CREDITS.md"), path.join(path.dirname(dest), "CREDITS.md"));
writeFileSync(path.join(OUT, "graph.txt"), graph.join(";\n"));
execFileSync(
  "ffmpeg",
  [
    "-y", "-hide_banner", "-loglevel", "error",
    ...inputs,
    "-/filter_complex", "graph.txt",
    "-map", "[v]", ...(hasAudio ? ["-map", "[a]", "-c:a", "aac", "-b:a", "192k", "-ar", "48000"] : []),
    "-t", END,
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-r", "30",
    "-movflags", "+faststart",
    dest,
  ],
  { cwd: OUT, stdio: "inherit" },
);
console.log(`wrote ${dest} (${END} s, ${voice.length} voice lines, ${events.length} sfx, music: ${music ?? "none"})`);

// Builds the demo mp4 from record.ts output: timestamped frames → constant 30 fps 1080p H.264, fades at both ends.
//   web\node_modules\.bin\tsx scripts\demo\assemble.ts   → notes/video/fides-demo.mp4 (fides-demo-local.mp4 for local runs)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const OUT = path.join(__dirname, "out");
const tl = JSON.parse(readFileSync(path.join(OUT, "timeline.json"), "utf8")) as {
  chain: string;
  end: number;
  frames: { file: string; t: number }[];
};
const dest = path.resolve(__dirname, "../../notes/video", tl.chain === "local" ? "fides-demo-local.mp4" : "fides-demo.mp4");
mkdirSync(path.dirname(dest), { recursive: true });

// concat demuxer: each frame shown until the next one arrived
const lines: string[] = [];
tl.frames.forEach((f, i) => {
  const next = tl.frames[i + 1]?.t ?? tl.end;
  lines.push(`file 'frames/${f.file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
});
lines.push(`file 'frames/${tl.frames.at(-1)!.file}'`);
writeFileSync(path.join(OUT, "frames.txt"), lines.join("\n"));

const fadeOut = Math.max(0, tl.end - 1.2).toFixed(2);
execFileSync(
  "ffmpeg",
  [
    "-y", "-hide_banner", "-loglevel", "error",
    "-f", "concat", "-safe", "0", "-i", "frames.txt",
    "-vf",
    `fps=30,scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:white,` +
      `fade=t=in:st=0:d=0.8,fade=t=out:st=${fadeOut}:d=1.2,format=yuv420p`,
    "-t", tl.end.toFixed(2),
    "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-r", "30",
    "-movflags", "+faststart",
    dest,
  ],
  { cwd: OUT, stdio: "inherit" },
);
console.log(`wrote ${dest} (${tl.end.toFixed(1)} s)`);

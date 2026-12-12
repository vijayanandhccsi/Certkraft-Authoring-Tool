import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

let cachedAvailable: boolean | null = null;
let warningLogged = false;

export function getFfprobeBinary(): string {
  return process.env.FFPROBE_PATH?.trim() || "ffprobe";
}

export function checkFfprobeAvailable(binary = getFfprobeBinary()): boolean {
  if (cachedAvailable !== null) {
    return cachedAvailable;
  }
  try {
    execFileSync(binary, ["-version"], { stdio: "ignore" });
    cachedAvailable = true;
  } catch {
    cachedAvailable = false;
    if (!warningLogged) {
      warningLogged = true;
      console.warn(
        "Warning: ffprobe not found on PATH; video and audio durations will be saved as null. Install with: sudo apt install ffmpeg",
      );
    }
  }
  return cachedAvailable;
}

export function resetFfprobeCacheForTest(): void {
  cachedAvailable = null;
  warningLogged = false;
}

export async function probeMediaDurationWithFfprobe(
  filePath: string,
  binary = getFfprobeBinary(),
): Promise<number | null> {
  if (!checkFfprobeAvailable(binary)) {
    return null;
  }
  try {
    const { stdout } = await execFileAsync(binary, [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ]);
    const parsed = Number.parseFloat(stdout.trim());
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return null;
    }
    return Math.round(parsed * 100) / 100;
  } catch {
    return null;
  }
}

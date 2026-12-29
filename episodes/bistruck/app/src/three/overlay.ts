import { clamp } from "./util";

const FONT = "'Segoe UI', 'DejaVu Sans', Verdana, Arial, sans-serif";

/** Watermark wajib DUNIA BLOXE: tengah frame, transparan, selalu tampil. */
export const WATERMARK = "DUNIA BLOXE";

export interface CaptionWord {
  text: string;
  /** detik mulai kata ini terucap (dari WordBoundary TTS) */
  start: number;
  /** detik kata selesai */
  end: number;
}

/**
 * Caption kata-per-kata sinkron audio: kata yang sedang terucap kuning,
 * yang sudah lewat putih, yang belum abu transparan. `words` = satu potongan
 * baris (3–6 kata) yang sedang tampil pada waktu t.
 */
export function drawCaption(c: CanvasRenderingContext2D, words: CaptionWord[], t: number, y = 1095) {
  if (!words.length) return;
  c.save();
  c.font = `bold 47px ${FONT}`;
  c.textAlign = "left";
  c.textBaseline = "middle";
  const gap = 14;
  const widths = words.map((w) => c.measureText(w.text).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  const padX = 26;
  const x0 = 360 - total / 2;
  c.beginPath();
  c.roundRect(x0 - padX, y - 42, total + padX * 2, 84, 22);
  c.fillStyle = "rgba(10,14,24,.62)";
  c.fill();
  let x = x0;
  words.forEach((w, i) => {
    const active = t >= w.start && t < w.end;
    c.fillStyle = active ? "#ffd94d" : t >= w.end ? "#ffffff" : "rgba(255,255,255,.55)";
    c.strokeStyle = "rgba(0,0,0,.55)";
    c.lineWidth = 5;
    c.strokeText(w.text, x, y);
    c.fillText(w.text, x, y);
    x += widths[i] + gap;
  });
  c.restore();
}

/** Lapisan 2D di atas WebGL, ruang 720×1280: flash transisi + watermark tengah. */
export function drawOverlay(c: CanvasRenderingContext2D, _t: number, flash: number) {
  c.clearRect(0, 0, 720, 1280);
  if (flash > 0) {
    c.fillStyle = `rgba(226,228,232,${clamp(flash)})`;
    c.fillRect(0, 0, 720, 1280);
  }
  c.save();
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `bold 46px ${FONT}`;
  (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "7px";
  c.shadowColor = "rgba(0,0,0,.35)";
  c.shadowBlur = 6;
  c.shadowOffsetY = 2;
  c.fillStyle = "rgba(255,255,255,.30)";
  c.fillText(WATERMARK, 360, 640);
  c.restore();
}

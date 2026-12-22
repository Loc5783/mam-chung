import { useSyncExternalStore } from "react";
import { isCalm } from "./motion";

const soundKey = "mam-chung-sound";
const soundListeners = new Set<() => void>();

/** The fun sounds: on unless turned off in Cài đặt or with the speaker. */
export const soundOn = () => localStorage.getItem(soundKey) !== "off";

export function setSound(on: boolean) {
  if (on) localStorage.removeItem(soundKey);
  else localStorage.setItem(soundKey, "off");
  soundListeners.forEach((listener) => listener());
}

/** The sound switch, kept in step everywhere it shows. Turning it on pops. */
export function useSound() {
  const on = useSyncExternalStore((listener) => {
    soundListeners.add(listener);
    return () => soundListeners.delete(listener);
  }, soundOn);
  const change = (next: boolean) => {
    setSound(next);
    if (next) play("pop");
  };
  return [on, change] as const;
}

let audio: AudioContext | undefined;

/** Made on the first sound, which always follows a tap, so browsers allow it. */
function player() {
  if (!audio) {
    const Player =
      window.AudioContext ??
      (window as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Player) return undefined;
    audio = new Player();
  }
  if (audio.state === "suspended") void audio.resume();
  return audio;
}

/** One note that slides to another pitch and fades out. */
function tone(
  pitch: number,
  length: number,
  shape: OscillatorType,
  volume: number,
  slideTo?: number,
) {
  try {
    const out = player();
    if (!out) return;
    const now = out.currentTime;
    const note = out.createOscillator();
    const gain = out.createGain();
    note.type = shape;
    note.frequency.setValueAtTime(pitch, now);
    if (slideTo)
      note.frequency.exponentialRampToValueAtTime(slideTo, now + length);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + length);
    note.connect(gain);
    gain.connect(out.destination);
    note.start();
    note.stop(now + length);
  } catch {
    // A sound that cannot play is skipped; it never stops what the tap does.
  }
}

const sounds = {
  pop: () => tone(480, 0.14, "sine", 0.14, 780),
  uncheck: () => tone(380, 0.12, "sine", 0.09, 260),
  click: () => tone(520, 0.07, "triangle", 0.08, 620),
  star: () => {
    tone(880, 0.15, "sine", 0.1, 1320);
    setTimeout(() => tone(1320, 0.18, "triangle", 0.08, 1760), 70);
  },
  cheer: () =>
    [523.25, 659.25, 783.99, 1046.5].forEach((pitch, i) =>
      setTimeout(() => tone(pitch, 0.22, "triangle", 0.12), i * 85),
    ),
};

export function play(name: keyof typeof sounds) {
  if (soundOn()) sounds[name]();
}

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  turn: number;
  spin: number;
  round: boolean;
};
const confettiColors = ["#FF6B9D", "#3CE8B5", "#FFD166", "#38BDF8", "#FFFFFF"];
let sheet: HTMLCanvasElement | undefined;
let pen: CanvasRenderingContext2D | undefined;
let pieces: Piece[] = [];
let drawing = false;

/** One canvas over the whole window, made on the first burst. */
function surface() {
  if (!sheet) {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return undefined;
    canvas.className = "confetti";
    canvas.setAttribute("aria-hidden", "true");
    document.body.append(canvas);
    sheet = canvas;
    pen = context;
  }
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(window.innerWidth * ratio);
  const height = Math.round(window.innerHeight * ratio);
  if (sheet.width !== width || sheet.height !== height) {
    sheet.width = width;
    sheet.height = height;
  }
  pen!.setTransform(ratio, 0, 0, ratio, 0, 0);
  return pen;
}

function draw() {
  const context = pen!;
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  pieces = pieces.filter((p) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.18;
    p.vx *= 0.985;
    p.alpha -= 0.018;
    p.turn += p.spin;
    if (p.alpha <= 0) return false;
    context.save();
    context.globalAlpha = p.alpha;
    context.translate(p.x, p.y);
    context.rotate((p.turn * Math.PI) / 180);
    context.fillStyle = p.color;
    if (p.round) {
      context.beginPath();
      context.arc(0, 0, p.size / 2.2, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
    }
    context.restore();
    return true;
  });
  drawing = pieces.length > 0;
  if (drawing) requestAnimationFrame(draw);
}

/** Confetti flying out from a point on the screen. Skipped when motion is off. */
export function burst(
  x: number,
  y: number,
  count = 24,
  colors = confettiColors,
) {
  if (isCalm() || !surface()) return;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const speed = 2.5 + Math.random() * 6.5;
    pieces.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      size: 4 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
      turn: Math.random() * 360,
      spin: (Math.random() - 0.5) * 12,
      round: Math.random() <= 0.4,
    });
  }
  if (!drawing) {
    drawing = true;
    requestAnimationFrame(draw);
  }
}

/** Confetti from the middle of an element, such as a tick box. */
export function burstAt(element: Element, count?: number, colors?: string[]) {
  const box = element.getBoundingClientRect();
  burst(box.left + box.width / 2, box.top + box.height / 2, count, colors);
}

const cheerListeners = new Set<(quote: string) => void>();

/** Bé Mầm says the quote, if Bé Mầm is on the screen. */
export function cheer(quote: string) {
  cheerListeners.forEach((listener) => listener(quote));
}

export function onCheer(listener: (quote: string) => void) {
  cheerListeners.add(listener);
  return () => {
    cheerListeners.delete(listener);
  };
}

/** Everything is done: music, two big bursts and a word from Bé Mầm. */
export function celebrate() {
  play("cheer");
  cheer("Nở hoa rồi! Bạn giỏi quá đi! 🌸🎉");
  setTimeout(() => {
    burst(window.innerWidth * 0.35, window.innerHeight * 0.4, 45);
    burst(window.innerWidth * 0.65, window.innerHeight * 0.4, 45);
  }, 160);
}

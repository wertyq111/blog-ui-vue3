import type { TimePeriod } from "@/views/home/day-cycle";

export type CharId = "purple" | "black" | "orange" | "yellow";

export type InteractionMode =
  | "idle"
  | "username"
  | "passwordHidden"
  | "passwordVisible"
  | "captcha"
  | "error"
  | "celebrate";

export interface LoginInteractionState {
  mode: InteractionMode;
  typingProgress: number;
  capsLock: boolean;
}

export interface BubbleScreenPos {
  x: number;
  y: number;
  visible: boolean;
}

export interface LoginSceneOptions {
  period: TimePeriod;
  reducedMotion: boolean;
  mobile: boolean;
  onSpeech?: (charId: CharId, text: string) => void;
  onToyToast?: (text: string) => void;
  onBubblePosition?: (pos: BubbleScreenPos) => void;
}

export interface Login3DScene {
  setPeriod(period: TimePeriod): void;
  setInteraction(state: LoginInteractionState): void;
  setPointer(nx: number, ny: number): void;
  setSplitLayout(cardVisible: boolean): void;
  triggerTypingTick(): void;
  triggerError(): void;
  triggerCelebrate(): void;
  replayUnfold(): void;
  resetCamera(): void;
  pause(): void;
  resume(): void;
  dispose(): void;
}

export const LOGIN_MOOD_OPTIONS: Array<{ key: TimePeriod; label: string; icon: string }> = [
  { key: "morning", label: "清晨", icon: "🌅" },
  { key: "afternoon", label: "午后", icon: "☀️" },
  { key: "sunset", label: "黄昏", icon: "🌇" },
  { key: "night", label: "星夜", icon: "🌌" },
];

export function getAutoLoginPeriod(): TimePeriod {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 8) return "morning";
  if (hour >= 8 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 19) return "sunset";
  return "night";
}

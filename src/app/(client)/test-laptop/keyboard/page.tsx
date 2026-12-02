"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  RotateCcw,
  ArrowLeft,
  Volume2,
  VolumeX,
  AlertTriangle,
  Keyboard as KeyboardIcon,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ---- Web Audio: âm thanh bàn phím tối ưu (tái sử dụng noise buffer, không cấp phát lại mỗi lần bấm) ----
type SoundProfile = "thock" | "clicky" | "soft" | "typewriter";

const VN_IME_CHAR_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

function buildNoiseBuffer(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * decay));
  }
  return buffer;
}

function createKeyClickSound(
  ctx: AudioContext,
  noiseBuf: AudioBuffer,
  profile: SoundProfile,
  volume: number,
  isKeyUp = false,
) {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(isKeyUp ? volume * 0.35 : volume, now);
  master.connect(ctx.destination);

  if (profile === "thock") {
    // Tiếng "thock" trầm ấm (PBT keycap + switch êm)
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isKeyUp ? 190 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.042);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.85, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(oscGain);
    oscGain.connect(master);
    osc.start(now);
    osc.stop(now + 0.046);

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(isKeyUp ? 1100 : 850, now);
    bp.Q.setValueAtTime(1.4, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(master);
    noise.start(now);
    noise.stop(now + 0.03);
  } else if (profile === "clicky") {
    // Tiếng Blue Switch giòn, sắc nét
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(1800, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.65, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(master);
    noise.start(now);
    noise.stop(now + 0.025);

    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(isKeyUp ? 2200 : 2800, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.016);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.5, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    osc.connect(oscGain);
    oscGain.connect(master);
    osc.start(now);
    osc.stop(now + 0.02);
  } else if (profile === "soft") {
    // Tiếng phím laptop (scissor / membrane) nhẹ nhàng
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2400, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.42, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(master);
    noise.start(now);
    noise.stop(now + 0.022);
  } else {
    // Typewriter cổ điển
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(isKeyUp ? 1400 : 1900, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.026);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.45, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(oscGain);
    oscGain.connect(master);
    osc.start(now);
    osc.stop(now + 0.03);
  }
}

// ---- Kiểu dữ liệu 1 phím ----
type Key = {
  code: string;
  label: string;
  width?: string;
  spacer?: boolean;
  noCount?: boolean;
  extra?: string;
};

type KbSection = Key[][];
type KbLayout = {
  id: string;
  name: string;
  main: KbSection;
  nav?: KbSection;
  numpad?: KbSection;
};

const S = (width = "w-11"): Key => ({ code: "", label: "", spacer: true, width });

// ======================= LAYOUT: LAPTOP FULL-SIZE (WINDOWS) =======================
const LAYOUT_FULL: KbLayout = {
  id: "full",
  name: "Laptop Full-size (Windows)",
  main: [
    [
      { code: "Escape", label: "Esc" },
      { code: "F1", label: "F1" }, { code: "F2", label: "F2" }, { code: "F3", label: "F3" }, { code: "F4", label: "F4" },
      { code: "F5", label: "F5" }, { code: "F6", label: "F6" }, { code: "F7", label: "F7" }, { code: "F8", label: "F8" },
      { code: "F9", label: "F9" }, { code: "F10", label: "F10" }, { code: "F11", label: "F11" }, { code: "F12", label: "F12" },
    ],
    [
      { code: "Backquote", label: "~" },
      { code: "Digit1", label: "1" }, { code: "Digit2", label: "2" }, { code: "Digit3", label: "3" }, { code: "Digit4", label: "4" },
      { code: "Digit5", label: "5" }, { code: "Digit6", label: "6" }, { code: "Digit7", label: "7" }, { code: "Digit8", label: "8" },
      { code: "Digit9", label: "9" }, { code: "Digit0", label: "0" }, { code: "Minus", label: "-" }, { code: "Equal", label: "=" },
      { code: "Backspace", label: "Backspace", width: "w-[4.5rem]", extra: "text-[10px]" },
    ],
    [
      { code: "Tab", label: "Tab", width: "w-14" },
      { code: "KeyQ", label: "Q" }, { code: "KeyW", label: "W" }, { code: "KeyE", label: "E" }, { code: "KeyR", label: "R" },
      { code: "KeyT", label: "T" }, { code: "KeyY", label: "Y" }, { code: "KeyU", label: "U" }, { code: "KeyI", label: "I" },
      { code: "KeyO", label: "O" }, { code: "KeyP", label: "P" }, { code: "BracketLeft", label: "[" }, { code: "BracketRight", label: "]" },
      { code: "Backslash", label: "\\", width: "w-12" },
    ],
    [
      { code: "CapsLock", label: "Caps", width: "w-16", extra: "text-[10px]" },
      { code: "KeyA", label: "A" }, { code: "KeyS", label: "S" }, { code: "KeyD", label: "D" }, { code: "KeyF", label: "F" },
      { code: "KeyG", label: "G" }, { code: "KeyH", label: "H" }, { code: "KeyJ", label: "J" }, { code: "KeyK", label: "K" },
      { code: "KeyL", label: "L" }, { code: "Semicolon", label: ";" }, { code: "Quote", label: "'" },
      { code: "Enter", label: "Enter", width: "w-[4.5rem]", extra: "text-[10px]" },
    ],
    [
      { code: "ShiftLeft", label: "Shift", width: "w-20", extra: "text-[10px]" },
      { code: "KeyZ", label: "Z" }, { code: "KeyX", label: "X" }, { code: "KeyC", label: "C" }, { code: "KeyV", label: "V" },
      { code: "KeyB", label: "B" }, { code: "KeyN", label: "N" }, { code: "KeyM", label: "M" },
      { code: "Comma", label: "," }, { code: "Period", label: "." }, { code: "Slash", label: "/" },
      { code: "ShiftRight", label: "Shift", width: "w-20", extra: "text-[10px]" },
    ],
    [
      { code: "ControlLeft", label: "Ctrl", width: "w-14", extra: "text-[10px]" },
      { code: "MetaLeft", label: "Win", width: "w-12", extra: "text-[10px]" },
      { code: "AltLeft", label: "Alt", width: "w-12", extra: "text-[10px]" },
      { code: "Space", label: "Space", width: "flex-1 min-w-[180px]" },
      { code: "AltRight", label: "Alt", width: "w-12", extra: "text-[10px]" },
      { code: "MetaRight", label: "Win", width: "w-12", extra: "text-[10px]" },
      { code: "ContextMenu", label: "☰", width: "w-12" },
      { code: "ControlRight", label: "Ctrl", width: "w-14", extra: "text-[10px]" },
    ],
  ],
  nav: [
    [{ code: "PrintScreen", label: "PrtSc", extra: "text-[9px]" }, { code: "ScrollLock", label: "ScrLk", extra: "text-[9px]" }, { code: "Pause", label: "Pause", extra: "text-[9px]" }],
    [{ code: "Insert", label: "Ins", extra: "text-[10px]" }, { code: "Home", label: "Home", extra: "text-[9px]" }, { code: "PageUp", label: "PgUp", extra: "text-[9px]" }],
    [{ code: "Delete", label: "Del", extra: "text-[10px]" }, { code: "End", label: "End", extra: "text-[10px]" }, { code: "PageDown", label: "PgDn", extra: "text-[9px]" }],
    [S(), S(), S()],
    [S(), { code: "ArrowUp", label: "▲" }, S()],
    [{ code: "ArrowLeft", label: "◀" }, { code: "ArrowDown", label: "▼" }, { code: "ArrowRight", label: "▶" }],
  ],
  numpad: [
    [S(), S(), S(), S()],
    [{ code: "NumLock", label: "Num", extra: "text-[10px]" }, { code: "NumpadDivide", label: "/" }, { code: "NumpadMultiply", label: "*" }, { code: "NumpadSubtract", label: "-" }],
    [{ code: "Numpad7", label: "7" }, { code: "Numpad8", label: "8" }, { code: "Numpad9", label: "9" }, { code: "NumpadAdd", label: "+" }],
    [{ code: "Numpad4", label: "4" }, { code: "Numpad5", label: "5" }, { code: "Numpad6", label: "6" }, S()],
    [{ code: "Numpad1", label: "1" }, { code: "Numpad2", label: "2" }, { code: "Numpad3", label: "3" }, { code: "NumpadEnter", label: "↵", extra: "text-[10px]" }],
    [{ code: "Numpad0", label: "0", width: "w-[5.75rem]" }, { code: "NumpadDecimal", label: "." }, S()],
  ],
};

// ======================= LAYOUT: MACBOOK =======================
const LAYOUT_MAC: KbLayout = {
  id: "mac",
  name: "MacBook",
  main: [
    [
      { code: "Escape", label: "esc", width: "w-14", extra: "text-[10px]" },
      { code: "F1", label: "F1" }, { code: "F2", label: "F2" }, { code: "F3", label: "F3" }, { code: "F4", label: "F4" },
      { code: "F5", label: "F5" }, { code: "F6", label: "F6" }, { code: "F7", label: "F7" }, { code: "F8", label: "F8" },
      { code: "F9", label: "F9" }, { code: "F10", label: "F10" }, { code: "F11", label: "F11" }, { code: "F12", label: "F12" },
      { code: "Power", label: "⏻", noCount: true },
    ],
    [
      { code: "Backquote", label: "`" },
      { code: "Digit1", label: "1" }, { code: "Digit2", label: "2" }, { code: "Digit3", label: "3" }, { code: "Digit4", label: "4" },
      { code: "Digit5", label: "5" }, { code: "Digit6", label: "6" }, { code: "Digit7", label: "7" }, { code: "Digit8", label: "8" },
      { code: "Digit9", label: "9" }, { code: "Digit0", label: "0" }, { code: "Minus", label: "-" }, { code: "Equal", label: "=" },
      { code: "Backspace", label: "delete", width: "w-16", extra: "text-[10px]" },
    ],
    [
      { code: "Tab", label: "tab", width: "w-16", extra: "text-[10px]" },
      { code: "KeyQ", label: "Q" }, { code: "KeyW", label: "W" }, { code: "KeyE", label: "E" }, { code: "KeyR", label: "R" },
      { code: "KeyT", label: "T" }, { code: "KeyY", label: "Y" }, { code: "KeyU", label: "U" }, { code: "KeyI", label: "I" },
      { code: "KeyO", label: "O" }, { code: "KeyP", label: "P" }, { code: "BracketLeft", label: "[" }, { code: "BracketRight", label: "]" },
      { code: "Backslash", label: "\\" },
    ],
    [
      { code: "CapsLock", label: "caps", width: "w-[4.5rem]", extra: "text-[10px]" },
      { code: "KeyA", label: "A" }, { code: "KeyS", label: "S" }, { code: "KeyD", label: "D" }, { code: "KeyF", label: "F" },
      { code: "KeyG", label: "G" }, { code: "KeyH", label: "H" }, { code: "KeyJ", label: "J" }, { code: "KeyK", label: "K" },
      { code: "KeyL", label: "L" }, { code: "Semicolon", label: ";" }, { code: "Quote", label: "'" },
      { code: "Enter", label: "return", width: "w-[5.25rem]", extra: "text-[10px]" },
    ],
    [
      { code: "ShiftLeft", label: "⇧ shift", width: "w-[6rem]", extra: "text-[10px]" },
      { code: "KeyZ", label: "Z" }, { code: "KeyX", label: "X" }, { code: "KeyC", label: "C" }, { code: "KeyV", label: "V" },
      { code: "KeyB", label: "B" }, { code: "KeyN", label: "N" }, { code: "KeyM", label: "M" },
      { code: "Comma", label: "," }, { code: "Period", label: "." }, { code: "Slash", label: "/" },
      { code: "ShiftRight", label: "⇧ shift", width: "w-[6rem]", extra: "text-[10px]" },
    ],
    [
      { code: "Fn", label: "fn", extra: "text-[10px]", noCount: true },
      { code: "ControlLeft", label: "⌃", extra: "text-sm" },
      { code: "AltLeft", label: "⌥", extra: "text-sm" },
      { code: "MetaLeft", label: "⌘", width: "w-14", extra: "text-sm" },
      { code: "Space", label: "", width: "flex-1 min-w-[200px]" },
      { code: "MetaRight", label: "⌘", width: "w-14", extra: "text-sm" },
      { code: "AltRight", label: "⌥", extra: "text-sm" },
      { code: "ArrowLeft", label: "◀", width: "w-9" },
      { code: "ArrowUp", label: "▲", width: "w-9" },
      { code: "ArrowDown", label: "▼", width: "w-9" },
      { code: "ArrowRight", label: "▶", width: "w-9" },
    ],
  ],
};

const LAYOUTS: KbLayout[] = [LAYOUT_FULL, LAYOUT_MAC];

/** Lấy tất cả code phím thật (tính điểm) của 1 layout. */
function countableCodes(layout: KbLayout): string[] {
  const codes: string[] = [];
  const sections = [layout.main, layout.nav ?? [], layout.numpad ?? []];
  for (const section of sections) {
    for (const row of section) {
      for (const key of row) {
        if (!key.spacer && !key.noCount && key.code) codes.push(key.code);
      }
    }
  }
  return codes;
}

export default function KeyboardPage() {
  const router = useRouter();
  const [layoutId, setLayoutId] = useState<string>("full");
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set());
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set());
  const [lastEvent, setLastEvent] = useState<{ code: string; key: string } | null>(null);
  const [imeDetected, setImeDetected] = useState(false);

  // --- Âm thanh ---
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundProfile, setSoundProfile] = useState<SoundProfile>("thock");
  const [soundVolume, setSoundVolume] = useState(0.75);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseBufRef = useRef<AudioBuffer | null>(null);
  const lastLetterTsRef = useRef<number>(0);

  const getAudioCtx = useCallback(() => {
    if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      noiseBufRef.current = buildNoiseBuffer(ctx, 0.045, 0.16);
    }
    if (audioCtxRef.current.state === "suspended") {
      void audioCtxRef.current.resume();
    }
    if (!noiseBufRef.current) {
      noiseBufRef.current = buildNoiseBuffer(audioCtxRef.current, 0.045, 0.16);
    }
    return { ctx: audioCtxRef.current, noiseBuf: noiseBufRef.current };
  }, []);

  const playKeySound = useCallback(
    (isKeyUp = false) => {
      if (!soundEnabled) return;
      try {
        const { ctx, noiseBuf } = getAudioCtx();
        createKeyClickSound(ctx, noiseBuf, soundProfile, soundVolume, isKeyUp);
      } catch {
        // Bỏ qua lỗi AudioContext nếu trình duyệt chưa cho phép
      }
    },
    [soundEnabled, soundProfile, soundVolume, getAudioCtx],
  );

  useEffect(() => {
    return () => {
      void audioCtxRef.current?.close();
    };
  }, []);

  const layout = LAYOUTS.find((l) => l.id === layoutId) ?? LAYOUT_FULL;

  // Tự thu nhỏ bàn phím cho vừa bề ngang khung (tránh scroll ngang).
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [boardHeight, setBoardHeight] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const board = boardRef.current;
    if (!wrap || !board) return;
    const recompute = () => {
      const available = wrap.clientWidth;
      const naturalW = board.scrollWidth;
      const naturalH = board.scrollHeight;
      if (!naturalW) return;
      const next = naturalW > available ? available / naturalW : 1;
      setScale(next);
      setBoardHeight(naturalH * next);
    };
    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(wrap);
    ro.observe(board);
    return () => ro.disconnect();
  }, [layoutId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Phát hiện bộ gõ tiếng Việt (Unikey / EVKey / IME)
      const now = performance.now();
      const isComposition =
        e.isComposing ||
        e.key === "Process" ||
        e.keyCode === 229 ||
        VN_IME_CHAR_RE.test(e.key);

      // Unikey hay tự bắn Backspace ảo (keyCode=8, code="" hoặc ngay sau phím chữ <15ms)
      const isSyntheticBackspace =
        (e.key === "Backspace" && !e.code) ||
        (e.code === "Backspace" && now - lastLetterTsRef.current < 12);

      if (isComposition || isSyntheticBackspace) {
        setImeDetected(true);
        if (isComposition || !e.code) return;
      }

      const code = e.code;
      if (!code) return;

      if (/^Key[A-Z]$/.test(code)) {
        lastLetterTsRef.current = now;
      }

      if (!e.repeat) {
        playKeySound(false);
        setLastEvent({ code, key: e.key });
      }

      setPressedKeys((prev) => {
        if (prev.has(code)) return prev;
        const next = new Set(prev);
        next.add(code);
        return next;
      });
      setActiveKeys((prev) => {
        if (prev.has(code)) return prev;
        const next = new Set(prev);
        next.add(code);
        return next;
      });
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const code = e.code;
      if (!code) return;

      // Một số phím như PrintScreen trên Windows chỉ bắn keyup mà không bắn keydown
      setPressedKeys((prev) => {
        if (prev.has(code)) return prev;
        playKeySound(false);
        setLastEvent({ code, key: e.key });
        const next = new Set(prev);
        next.add(code);
        return next;
      });

      setActiveKeys((prev) => {
        if (!prev.has(code)) return prev;
        const next = new Set(prev);
        next.delete(code);
        return next;
      });
    };

    const clearActive = () => {
      setActiveKeys((prev) => (prev.size === 0 ? prev : new Set()));
    };

    const handleVisibility = () => {
      if (document.hidden) clearActive();
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    window.addEventListener("keyup", handleKeyUp, { capture: true });
    window.addEventListener("blur", clearActive);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
      window.removeEventListener("keyup", handleKeyUp, { capture: true });
      window.removeEventListener("blur", clearActive);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [playKeySound]);

  // Chỉ đếm phím thuộc layout hiện tại đã được bấm.
  const codes = useMemo(() => countableCodes(layout), [layout]);
  const totalKeys = codes.length;
  const pressedCount = useMemo(
    () => codes.filter((c) => pressedKeys.has(c)).length,
    [codes, pressedKeys],
  );
  const allPassed = totalKeys > 0 && pressedCount === totalKeys;

  const resetKeyboard = () => {
    setPressedKeys(new Set());
    setActiveKeys(new Set());
    setLastEvent(null);
    setImeDetected(false);
  };

  const renderKey = (key: Key, idx: number) => {
    if (key.spacer) {
      return <div key={`sp-${idx}`} className={cn("h-11 shrink-0", key.width ?? "w-11")} />;
    }
    const isPressed = pressedKeys.has(key.code);
    const isActive = activeKeys.has(key.code);

    let bgClass = "bg-white border-zinc-200 text-zinc-800";
    if (isPressed) {
      bgClass =
        "bg-emerald-600 border-emerald-600 text-white shadow-[0_0_0_2px_rgba(16,185,129,0.25)]";
    }
    if (isActive) {
      bgClass = "bg-zinc-900 border-zinc-900 text-white scale-95 shadow-inner";
    }

    return (
      <div
        key={key.code}
        className={cn(
          "flex h-11 shrink-0 items-center justify-center rounded-md border font-semibold shadow-sm transform-gpu transition-all duration-75 ease-out",
          key.width ?? "w-11",
          key.extra ?? "text-xs",
          bgClass,
        )}
      >
        {key.label}
      </div>
    );
  };

  const renderSection = (section: KbSection, keyPrefix: string) => (
    <div className="space-y-1.5">
      {section.map((row, i) => (
        <div key={`${keyPrefix}-${i}`} className="flex justify-center gap-1.5">
          {row.map((key, j) => renderKey(key, j))}
        </div>
      ))}
    </div>
  );

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <Button variant="ghost" className="mb-4" onClick={() => router.push("/test-laptop")}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Quay lại
      </Button>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyboardIcon className="h-5 w-5" />
              Test Bàn phím
            </CardTitle>
            <CardDescription>
              Bấm các phím trên bàn phím vật lý để kiểm tra. Phím hoạt động tốt sẽ đổi màu xanh.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-lg border bg-muted/50 px-3 py-1.5 text-sm font-semibold whitespace-nowrap tabular-nums">
              Đã bấm:{" "}
              <span className={cn(allPassed ? "text-emerald-600" : "text-foreground")}>
                {pressedCount}/{totalKeys}
              </span>{" "}
              phím
            </div>
            <Button variant="outline" size="sm" onClick={resetKeyboard}>
              <RotateCcw className="mr-2 h-4 w-4" /> Reset
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Cảnh báo Unikey / Bộ gõ tiếng Việt */}
          <div
            className={cn(
              "flex items-start gap-3 rounded-xl border p-3.5 text-xs sm:text-sm transition-colors",
              imeDetected
                ? "border-rose-300 bg-rose-50 text-rose-900"
                : "border-amber-200 bg-amber-50/80 text-amber-900",
            )}
          >
            <AlertTriangle
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0",
                imeDetected ? "text-rose-600 animate-pulse" : "text-amber-600",
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {imeDetected
                  ? "Phát hiện Unikey / Bộ gõ tiếng Việt đang bật!"
                  : "Lưu ý trước khi test: Tắt Unikey / chuyển sang Tiếng Anh (EN)"}
              </p>
              <p className="mt-0.5 text-xs opacity-85">
                {imeDetected
                  ? "Bộ gõ tiếng Việt đang can thiệp phím (gây tự nhảy Backspace hoặc sai mã phím). Hãy nhấn Ctrl + Shift hoặc Alt + Z để tắt Unikey rồi bấm Reset để test lại chính xác."
                  : "Nếu đang bật Unikey/EVKey ở chế độ gõ Tiếng Việt (V), các phím chữ có dấu có thể tự sinh phím Backspace ảo hoặc lệch phím."}
              </p>
            </div>
            {imeDetected && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setImeDetected(false)}
                className="h-7 shrink-0 border-rose-300 bg-white px-2.5 text-xs text-rose-700 hover:bg-rose-100"
              >
                Đã tắt
              </Button>
            )}
          </div>

          {allPassed && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              Hoàn tất! Tất cả {totalKeys}/{totalKeys} phím đều hoạt động tốt.
            </div>
          )}

          {/* Bộ chọn layout + live info */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Kiểu bàn phím:</span>
              <div className="inline-flex rounded-lg border bg-muted p-1">
                {LAYOUTS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      setLayoutId(l.id);
                      resetKeyboard();
                    }}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-sm font-medium transition-all",
                      layoutId === l.id
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {l.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-md border bg-muted/40 px-2.5 py-1 font-mono">
                Đang giữ: <strong className="text-foreground">{activeKeys.size}</strong> phím
              </span>
              {lastEvent && (
                <span className="rounded-md border bg-muted/40 px-2.5 py-1 font-mono">
                  Vừa bấm: <strong className="text-foreground">{lastEvent.code}</strong>
                </span>
              )}
            </div>
          </div>

          {/* Điều khiển âm thanh */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-all",
                soundEnabled
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-400",
              )}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {soundEnabled ? "Âm thanh: Bật" : "Âm thanh: Tắt"}
            </button>

            {soundEnabled && (
              <>
                <div className="inline-flex flex-wrap rounded-lg border bg-white p-0.5 text-xs">
                  {(
                    [
                      { id: "thock", label: "🎧 Cơ êm (Thock)" },
                      { id: "clicky", label: "⚡ Blue Switch" },
                      { id: "soft", label: "🤫 Phím Laptop" },
                      { id: "typewriter", label: "🖨 Máy đánh chữ" },
                    ] as Array<{ id: SoundProfile; label: string }>
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSoundProfile(p.id);
                        try {
                          const { ctx, noiseBuf } = getAudioCtx();
                          createKeyClickSound(ctx, noiseBuf, p.id, soundVolume, false);
                        } catch {
                          // ignore
                        }
                      }}
                      className={cn(
                        "rounded-md px-2.5 py-1.5 font-medium transition-all",
                        soundProfile === p.id
                          ? "bg-zinc-900 text-white shadow-sm"
                          : "text-zinc-500 hover:text-zinc-800",
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="ml-auto flex items-center gap-2">
                  <Volume2 className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={soundVolume}
                    onChange={(e) => setSoundVolume(parseFloat(e.target.value))}
                    className="h-1.5 w-24 cursor-pointer appearance-none rounded-full bg-zinc-200 accent-zinc-900"
                  />
                  <span className="w-8 text-right text-xs text-zinc-500">
                    {Math.round(soundVolume * 100)}%
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Wrapper đo bề ngang; bàn phím tự scale cho vừa (không scroll ngang). */}
          <div ref={wrapRef} className="rounded-xl border border-zinc-200 bg-zinc-50 p-2 sm:p-4">
            <div style={{ height: boardHeight }} className="flex justify-center">
              <div
                ref={boardRef}
                style={{ transform: `scale(${scale})` }}
                className="w-max origin-top select-none transition-transform duration-150"
              >
                {layout.numpad || layout.nav ? (
                  <div className="flex items-start justify-center gap-4">
                    {renderSection(layout.main, "main")}
                    {layout.nav && <div className="pt-[3.375rem]">{renderSection(layout.nav, "nav")}</div>}
                    {layout.numpad && renderSection(layout.numpad, "numpad")}
                  </div>
                ) : (
                  <div className="mx-auto max-w-fit">{renderSection(layout.main, "main")}</div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="h-4 w-4 rounded border bg-white" />
              <span>Chưa bấm</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-4 w-4 rounded bg-zinc-900" />
              <span>Đang đè</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-4 w-4 rounded bg-emerald-600" />
              <span>Đã kiểm tra (Pass)</span>
            </div>
          </div>

          {layout.id === "mac" && (
            <p className="text-center text-xs text-muted-foreground">
              Lưu ý: phím <strong>fn</strong> và <strong>⏻</strong> (nguồn/Touch ID) trên macOS thường không gửi
              tín hiệu tới trình duyệt nên không tính điểm.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

// ── Types ─────────────────────────────────────────────────────────────────────
export type Song = {
  id: string;
  title: string;
  artist: string | null;
  file_url: string;
  duration_seconds: number | null;
  source?: "builtin" | "remote";
};

export type Channel = "left" | "right" | "both";

type PlayerContextValue = {
  // Songs
  songs: Song[];
  loadingSongs: boolean;
  songsError: string | null;
  currentIdx: number;
  currentSong: Song | null;
  // Playback
  isPlaying: boolean;
  channel: Channel;
  volume: number;
  currentTime: number;
  duration: number;
  // Controls
  togglePlay: () => Promise<void>;
  stop: () => Promise<void>;
  next: () => void;
  prev: () => void;
  seek: (t: number) => void;
  setChannel: (c: Channel) => void;
  setVolume: (v: number) => void;
  setIdx: (i: number) => void;
};

// ── Context ───────────────────────────────────────────────────────────────────
const PlayerContext = createContext<PlayerContextValue | null>(null);

export function useAudioPlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("useAudioPlayer must be used within TestLaptopAudioProvider");
  return ctx;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
/**
 * Pause an toàn: chờ promise play() đang treo lắng xuống rồi mới pause.
 * Tránh AbortError "play() request was interrupted by a call to pause()".
 */
async function safePause(
  audio: HTMLAudioElement | null,
  pending: React.MutableRefObject<Promise<void> | null>,
) {
  if (!audio) return;
  if (pending.current) {
    await pending.current.catch(() => {});
    pending.current = null;
  }
  audio.pause();
}

// ── Built-in test audio (served by Next.js API route) ────────────────────────
const BUILTIN_SONGS: Song[] = [
  {
    id: "test-tone-440",
    title: "Test Tone 440 Hz",
    artist: "Laptop Thành Võ Test",
    file_url: "/api/v1/test-audio/440",
    duration_seconds: 3,
    source: "builtin",
  },
  {
    id: "test-tone-880",
    title: "Test Tone 880 Hz",
    artist: "Laptop Thành Võ Test",
    file_url: "/api/v1/test-audio/880",
    duration_seconds: 3,
    source: "builtin",
  },
  {
    id: "test-tone-1000",
    title: "Test Tone 1 kHz",
    artist: "Laptop Thành Võ Test",
    file_url: "/api/v1/test-audio/1000",
    duration_seconds: 3,
    source: "builtin",
  },
  {
    id: "test-chirp",
    title: "Chirp 20 Hz → 20 kHz",
    artist: "Laptop Thành Võ Test",
    file_url: "/api/v1/test-audio/chirp",
    duration_seconds: 5,
    source: "builtin",
  },
  // ── Real music files (served from /public/Music/) ──────────────────────────
  {
    id: "music-hong-nhan-remix",
    title: "Hồng Nhan Remix 2025",
    artist: "Jack - J97 x Ness Remix",
    file_url: "/Music/hong-nhan-remix-ness.mp3",
    duration_seconds: 713,
    source: "builtin",
  },
  {
    id: "music-khuon-mat-dang-thuong",
    title: "Khuôn Mặt Đáng Thương (Synthwave)",
    artist: "Sơn Tùng M-TP",
    file_url: "/Music/khuon-mat-dang-thuong-sontung-synthwave.mp3",
    duration_seconds: 540,
    source: "builtin",
  },
  {
    id: "music-nhac-nay-nay",
    title: "Nhạc Này Nẩy (Rap Việt Mix)",
    artist: "HIEUTHUHAI, 24K.Right, Obito, Gill, Wxrdie, Tazle...",
    file_url: "/Music/nhac-nay-nay-rap-viet-mix.mp3",
    duration_seconds: 2625,
    source: "builtin",
  },
];

const CACHE_NAME = "laplap-test-audio-v1";

/**
 * Pre-fetch & cache all built-in test audio into Cache Storage so subsequent
 * plays are instant and survive offline. Fire-and-forget — failures are
 * silently logged because the network fetch itself is the fallback path.
 */
async function precacheBuiltinAudio(): Promise<void> {
  if (typeof caches === "undefined") return;
  try {
    const cache = await caches.open(CACHE_NAME);
    const urls = BUILTIN_SONGS.map((s) => s.file_url);
    await Promise.all(
      urls.map(async (url) => {
        const cached = await cache.match(url);
        if (cached) return;
        try {
          const res = await fetch(url, { cache: "reload" });
          if (res.ok) await cache.put(url, res.clone());
        } catch {
          // ignore — first play will still work via direct fetch
        }
      }),
    );
  } catch (err) {
    console.warn("[audio] precache failed", err);
  }
}

// ── Provider ──────────────────────────────────────────────────────────────────
export function TestLaptopAudioProvider({ children }: { children: React.ReactNode }) {
  // Songs
  const [songs, setSongs] = useState<Song[]>(BUILTIN_SONGS);
  const [loadingSongs, setLoadingSongs] = useState(true);
  const [songsError, setSongsError] = useState<string | null>(null);

  // Player state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [channel, setChannel] = useState<Channel>("both");
  const [volume, setVolume] = useState(0.8);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioInitRef = useRef(false);
  const gainRef = useRef<GainNode | null>(null);
  const pannerRef = useRef<StereoPannerNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const playPromiseRef = useRef<Promise<void> | null>(null);

  // ── Pre-cache built-in audio + fetch remote songs ───────────────────────────
  useEffect(() => {
    let cancelled = false;

    // Kick off cache pre-fetch in parallel; do not block UI
    void precacheBuiltinAudio();

    (async () => {
      try {
        setLoadingSongs(true);
        const res = await fetch("/api/v1/speaker-songs?active_only=true&pageSize=10");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (cancelled) return;
        const items: Song[] = (json?.data?.items ?? []).map((s: Song) => ({
          ...s,
          source: "remote",
        }));
        // Built-in first, then remote
        setSongs([...BUILTIN_SONGS, ...items]);
        setSongsError(null);
      } catch (e) {
        if (cancelled) return;
        // Keep built-in list, show a friendly notice
        setSongsError(
          "Không tải được danh sách bài nhạc từ máy chủ. Vẫn dùng được các bài test mặc định.",
        );
        console.warn("[audio] remote song fetch failed", e);
      } finally {
        if (!cancelled) setLoadingSongs(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // ── Setup Web Audio routing (chỉ 1 lần cho cả session) ──────────────────────
  const setupAudioGraph = useCallback((audio: HTMLAudioElement) => {
    if (audioInitRef.current) return; // MediaElementSource chỉ tạo được 1 lần/element
    if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctor();
    }
    const ctx = audioCtxRef.current;

    const source = ctx.createMediaElementSource(audio);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(0, ctx.currentTime);

    source.connect(gain);
    gain.connect(panner);
    panner.connect(ctx.destination);

    sourceRef.current = source;
    gainRef.current = gain;
    pannerRef.current = panner;
    audioInitRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Đổi src của cùng 1 <audio> khi bài hát thay đổi ─────────────────────────
  useEffect(() => {
    if (songs.length === 0) return;
    const song = songs[currentIdx];
    if (!song) return;

    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = "auto";

      audio.addEventListener("loadedmetadata", () => setDuration(audio.duration));
      audio.addEventListener("timeupdate", () => setCurrentTime(audio.currentTime));
      audio.addEventListener("ended", () => {
        setCurrentIdx((prev) => (prev + 1) % songs.length);
      });

      audioRef.current = audio;
      setupAudioGraph(audio);
    }

    const audio = audioRef.current;
    void safePause(audio, playPromiseRef).then(() => {
      audio.src = song.file_url;
      audio.load();
      setCurrentTime(0);
      setIsPlaying(false);
    });

    return () => {
      if (audioRef.current) {
        void safePause(audioRef.current, playPromiseRef);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIdx, songs, setupAudioGraph]);

  // ── Sync pan when channel changes ──────────────────────────────────────────
  useEffect(() => {
    if (!pannerRef.current || !audioCtxRef.current) return;
    pannerRef.current.pan.setValueAtTime(
      channel === "left" ? -1 : channel === "right" ? 1 : 0,
      audioCtxRef.current.currentTime,
    );
  }, [channel]);

  // ── Sync volume ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!gainRef.current || !audioCtxRef.current) return;
    gainRef.current.gain.setValueAtTime(volume, audioCtxRef.current.currentTime);
  }, [volume]);

  // ── Controls ───────────────────────────────────────────────────────────────
  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    const ctx = audioCtxRef.current;
    if (ctx?.state === "suspended") await ctx.resume();
    if (isPlaying) {
      setIsPlaying(false);
      await safePause(audio, playPromiseRef);
    } else {
      setIsPlaying(true);
      try {
        const p = audio.play();
        playPromiseRef.current = p;
        await p;
        playPromiseRef.current = null;
      } catch (e) {
        playPromiseRef.current = null;
        if ((e as DOMException)?.name === "AbortError") return;
        setIsPlaying(false);
        if ((e as DOMException)?.name === "NotSupportedError") {
          setSongsError("Không phát được file nhạc này (thiếu file hoặc server chưa sẵn sàng).");
        }
      }
    }
  }, [isPlaying]);

  const stop = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    setIsPlaying(false);
    setCurrentTime(0);
    await safePause(audio, playPromiseRef);
    audio.currentTime = 0;
  }, []);

  const next = useCallback(() => {
    void stop();
    setCurrentIdx((i) => (i + 1) % Math.max(1, songs.length));
  }, [stop, songs.length]);

  const prev = useCallback(() => {
    void stop();
    setCurrentIdx((i) => (i - 1 + Math.max(1, songs.length)) % Math.max(1, songs.length));
  }, [stop, songs.length]);

  const seek = useCallback((t: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = t;
    setCurrentTime(t);
  }, []);

  const setIdx = useCallback((i: number) => {
    setCurrentIdx(i);
  }, []);

  const setVol = useCallback((v: number) => {
    setVolume(v);
  }, []);

  const currentSong = songs[currentIdx] ?? null;

  // ── Context value ───────────────────────────────────────────────────────────
  const value = useMemo<PlayerContextValue>(
    () => ({
      songs,
      loadingSongs,
      songsError,
      currentIdx,
      currentSong,
      isPlaying,
      channel,
      volume,
      currentTime,
      duration,
      togglePlay,
      stop,
      next,
      prev,
      seek,
      setChannel,
      setVolume: setVol,
      setIdx,
    }),
    [
      songs,
      loadingSongs,
      songsError,
      currentIdx,
      currentSong,
      isPlaying,
      channel,
      volume,
      currentTime,
      duration,
      togglePlay,
      stop,
      next,
      prev,
      seek,
      setVol,
      setIdx,
    ],
  );

  return (
    <PlayerContext.Provider value={value}>
      {children}
    </PlayerContext.Provider>
  );
}

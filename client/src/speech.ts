import { useEffect, useRef, useState } from "react";

export type SpeakerRole = "A" | "B";
export type VoiceSettings = {
  accent: "us" | "uk";
  rate: number;
  /** Dialogue character: A and B get different voices/timbres, kept consistent for the whole scene. */
  speaker?: SpeakerRole;
  /** Scene id: varies the cast slightly between scenes while staying fixed within one. */
  castSeed?: string;
  /** Silence after the line finishes (used between lines when playing a whole dialogue). */
  pauseAfterMs?: number;
};
function safely<Result>(operation: () => Result): Result | undefined {
  try { return operation(); } catch { return undefined; }
}

const synth = safely(() => window.speechSynthesis);
export const ttsSupported = !!safely(() => synth && typeof window.SpeechSynthesisUtterance === "function"
  && typeof synth.speak === "function" && typeof synth.cancel === "function" && Array.isArray(synth.getVoices()));
export const recordingSupported = !!safely(() => typeof MediaRecorder === "function" && typeof navigator.mediaDevices?.getUserMedia === "function");

// ---------------------------------------------------------------------------
// Voice casting
//
// Each dialogue character is cast once and keeps that voice for the whole
// scene: A leans to a higher (usually female) voice, B to a lower (usually
// male) one, preferring the accent the user picked. When the device only
// offers one usable English voice, the characters are separated by pitch and
// pace instead. Novelty/robotic system voices are never cast.
// ---------------------------------------------------------------------------

const FEMALE_NAMES = ["samantha", "karen", "moira", "tessa", "fiona", "veena", "zira", "aria", "jenny", "ana ", "emma", "sonia", "libby", "maisie", "susan", "catherine", "hazel", "serena", "kate", "stephanie", "allison", "ava", "victoria", "princess", "kathy", "sandy", "shelley", "flo", "grandma", "female", "woman", "joanna", "salli", "kendra", "kimberly", "amy", "nicole"];
const MALE_NAMES = ["alex", "daniel", "oliver", "arthur", "george", "ryan", "brian", "christopher", "eric", "guy", "davis", "jason", "tony", "aaron", "bruce", "ralph", "junior", "reed", "rocko", "grandpa", "eddy", "male", " man", "matthew", "justin", "joey", "kevin", "rishi", "gordon", "russell"];
const NOVELTY_NAMES = ["albert", "bad news", "bahh", "bells", "boing", "bubbles", "cellos", "deranged", "good news", "hysterical", "organ", "trinoids", "whisper", "zarvox", "fred", "compact", "eloquence", "superstar", "wobble", "jester"];

type Gender = "female" | "male" | "unknown";
function genderOf(voice: SpeechSynthesisVoice): Gender {
  const name = ` ${voice.name.toLowerCase()} `;
  if (FEMALE_NAMES.some(hint => name.includes(hint))) return "female";
  if (MALE_NAMES.some(hint => name.includes(hint))) return "male";
  return "unknown";
}

function voiceScore(voice: SpeechSynthesisVoice, accent: "us" | "uk"): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.replace("_", "-").toLowerCase();
  let score = 0;
  if (lang === (accent === "uk" ? "en-gb" : "en-us")) score += 40;
  else if (lang.startsWith("en-")) score += 18;
  else if (lang === "en") score += 10;
  // Neural / natural voices sound far less mechanical than the legacy ones.
  if (/natural|neural|premium|enhanced/.test(name)) score += 30;
  if (name.includes("google")) score += 22;
  if (name.includes("microsoft")) score += 14;
  if (name.includes("siri")) score += 16;
  if (voice.localService) score += 4;
  if (voice.default) score += 2;
  return score;
}

function englishVoices(): SpeechSynthesisVoice[] {
  if (!ttsSupported || !synth) return [];
  return synth.getVoices()
    .filter(voice => voice.lang.replace("_", "-").toLowerCase().startsWith("en"))
    .filter(voice => !NOVELTY_NAMES.some(hint => voice.name.toLowerCase().includes(hint)));
}

const hash = (text: string) => {
  let value = 0;
  for (let index = 0; index < text.length; index++) value = (value * 31 + text.charCodeAt(index)) >>> 0;
  return value;
};

export type CastMember = { voice?: SpeechSynthesisVoice; gender: Gender };
export type Cast = { A: CastMember; B: CastMember; distinct: boolean };

// A cast, once chosen from a real voice list, is reused so a character never
// changes voice mid-dialogue just because the browser reported voices late.
const castCache = new Map<string, { cast: Cast; voiceCount: number }>();

function pickCast(accent: "us" | "uk", seed: string): Cast {
  const key = `${accent}|${seed}`;
  const entry = castCache.get(key);
  const voices = englishVoices();
  // Keep a cast once chosen, unless the browser has since reported more
  // voices and the characters are still sharing one: then re-cast so they
  // can get genuinely different voices.
  if (entry && (entry.cast.distinct || voices.length <= entry.voiceCount)
    && (!voices.length || [entry.cast.A.voice, entry.cast.B.voice].every(voice => !voice || voices.some(item => item.voiceURI === voice.voiceURI)))) return entry.cast;
  if (!voices.length) return { A: { gender: "female" }, B: { gender: "male" }, distinct: false };
  const ranked = [...voices].sort((left, right) => voiceScore(right, accent) - voiceScore(left, accent));
  const variant = hash(seed) % 3;
  const choose = (want: Gender, avoid?: SpeechSynthesisVoice): SpeechSynthesisVoice | undefined => {
    const pool = ranked.filter(voice => voice !== avoid);
    const matching = pool.filter(voice => genderOf(voice) === want);
    const candidates = matching.length ? matching : pool;
    if (!candidates.length) return undefined;
    // Rotate among near-best matches so different scenes feel like different
    // people, without ever dropping to a poor-quality voice.
    const top = candidates.filter(voice => voiceScore(voice, accent) >= voiceScore(candidates[0]!, accent) - 12).slice(0, 3);
    return top[variant % top.length];
  };
  const voiceA = choose("female");
  const voiceB = choose("male", voiceA) ?? voiceA;
  const cast: Cast = {
    A: { voice: voiceA, gender: voiceA ? genderOf(voiceA) : "female" },
    B: { voice: voiceB, gender: voiceB ? genderOf(voiceB) : "male" },
    distinct: !!voiceA && !!voiceB && voiceA.voiceURI !== voiceB.voiceURI,
  };
  castCache.set(key, { cast, voiceCount: voices.length });
  return cast;
}

/** The A/B cast for a scene, updating once the browser reports its voices. */
export function useVoiceCast(accent: "us" | "uk", seed = ""): Cast {
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!ttsSupported || !synth) return;
    const update = () => refresh(count => count + 1);
    safely(() => synth.addEventListener("voiceschanged", update));
    return () => { safely(() => synth.removeEventListener("voiceschanged", update)); };
  }, []);
  return safely(() => pickCast(accent, seed)) ?? { A: { gender: "female" }, B: { gender: "male" }, distinct: false };
}

// Prime the voice list early: many browsers only populate it asynchronously.
if (ttsSupported && synth) {
  safely(() => synth.addEventListener("voiceschanged", () => safely(() => synth.getVoices())));
}

function waitForVoices(): Promise<void> {
  if (!ttsSupported || !synth || englishVoices().length) return Promise.resolve();
  return new Promise(resolve => {
    const timer = window.setTimeout(done, 700);
    function done() {
      window.clearTimeout(timer);
      safely(() => synth?.removeEventListener("voiceschanged", done));
      resolve();
    }
    try { synth.addEventListener("voiceschanged", done); } catch { done(); }
  });
}

// ---------------------------------------------------------------------------
// Expressive prosody
//
// One flat utterance per line is what makes TTS sound mechanical. Instead a
// line is spoken clause by clause with a pitch/pace contour: questions lift
// at the end, exclamations get brighter and a touch faster, statements settle
// down, commas breathe, and sentences are separated by natural pauses. The
// variation is derived deterministically from the text, so replaying a line
// sounds the same every time.
// ---------------------------------------------------------------------------

type Segment = { text: string; end: string; first: boolean; last: boolean; sentence: string };
const ABBREVIATIONS = /\b(Dr|Mr|Mrs|Ms|St|Prof|Sr|Jr|vs|etc)\./g;

function segmentize(raw: string): Segment[] {
  const protectedText = raw.replace(ABBREVIATIONS, "$1\u0001");
  const sentences = protectedText.match(/[^.!?…]+(?:[.!?…]+["')\]]*)?\s*/g)?.map(part => part.trim()).filter(Boolean) ?? [raw];
  const segments: Segment[] = [];
  for (const sentence of sentences) {
    const restored = sentence.replace(/\u0001/g, ".");
    const ending = restored.match(/([.!?…]+)["')\]]*$/)?.[1] ?? "";
    const body = ending ? restored.slice(0, restored.lastIndexOf(ending)) : restored;
    // Split long sentences at commas/semicolons so each clause can carry its
    // own contour; short clauses stay together to avoid a choppy read.
    const clauses: { text: string; end: string }[] = [];
    let rest = body;
    for (;;) {
      const match = rest.match(/^(.+?)([,;:—–])\s+(.+)$/);
      const leftWords = match?.[1]?.split(/\s+/).length ?? 0;
      const rightWords = match?.[3]?.split(/\s+/).length ?? 0;
      if (!match || leftWords < 3 || rightWords < 3) break;
      clauses.push({ text: match[1]!.trim(), end: match[2]! });
      rest = match[3]!;
    }
    clauses.push({ text: rest.trim(), end: ending });
    clauses.forEach((clause, index) => {
      if (clause.text) segments.push({ ...clause, first: index === 0, last: index === clauses.length - 1, sentence: restored });
    });
  }
  return segments.length ? segments : [{ text: raw, end: "", first: true, last: true, sentence: raw }];
}

const WH_WORDS = /^(who|what|when|where|why|which|whose|whom|how)\b/i;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

function prosody(segment: Segment, basePitch: number, baseRate: number, index: number) {
  const words = segment.text.split(/\s+/).filter(Boolean).length;
  const question = segment.sentence.trimEnd().endsWith("?");
  const exclaim = segment.sentence.trimEnd().endsWith("!");
  let pitch = basePitch;
  let rate = baseRate;
  if (segment.first) pitch += 0.03; // onset lift, like starting a thought
  if (segment.last && question) pitch += WH_WORDS.test(segment.sentence.trim()) ? 0.05 : 0.12; // yes/no questions rise
  else if (segment.last && exclaim) pitch += 0.07;
  else if (segment.last && segment.end) pitch -= 0.045; // statements settle
  else if (!segment.last) { pitch += 0.025; rate *= 1.02; } // comma: hold the thought open
  if (exclaim) { pitch += 0.03; rate *= 1.04; }
  if (question) rate *= 0.99;
  if (words <= 3 && (exclaim || /^(hi|hey|hello|sure|great|thanks|wow|oh|well|right|yes|no)\b/i.test(segment.text))) { pitch += 0.04; rate *= 1.02; }
  if (words >= 14) rate *= 0.96; // give long clauses room
  else if (words <= 5 && segment.end) rate *= 1.02;
  if (/\bplease\b/i.test(segment.text)) { pitch += 0.02; rate *= 0.985; }
  // Deterministic micro-variation so consecutive clauses are never identical.
  const jitter = hash(`${segment.sentence}|${index}`) % 100 / 100 - 0.5;
  pitch += jitter * 0.03;
  rate *= 1 + jitter * 0.03;
  const pause = segment.last
    ? segment.end.includes("…") ? 460 : segment.end.includes("?") ? 330 : segment.end.includes("!") ? 310 : segment.end ? 280 : 0
    : segment.end === "," ? 135 : 190;
  return { pitch: clamp(pitch, 0.5, 1.65), rate: clamp(rate, 0.5, 1.6), pause: Math.round(pause / clamp(baseRate, 0.7, 1.2)) };
}

// Character timbres. With two real voices the pitch offsets stay mild and let
// the voices themselves differ; with a single shared voice the separation is
// stronger so A and B are still unmistakable.
function timbre(speaker: SpeakerRole | undefined, distinct: boolean, seed: string) {
  if (!speaker) return { pitch: 1, rateFactor: 1 };
  const variant = hash(seed) % 3;
  if (speaker === "A") return { pitch: (distinct ? 1.06 : 1.17) + [0, 0.04, -0.03][variant]!, rateFactor: 1.02 };
  return { pitch: (distinct ? 0.88 : 0.73) + [0, -0.04, 0.03][variant]!, rateFactor: 0.965 };
}

// ---------------------------------------------------------------------------
// Playback queue (one line at a time; stopSpeaking cancels everything)
// ---------------------------------------------------------------------------

let generation = 0;
let onCancel: (() => void) | undefined;
let pauseTimer: number | undefined;
let resumeTimer: number | undefined;

export function stopSpeaking() {
  generation++;
  if (pauseTimer) window.clearTimeout(pauseTimer);
  if (resumeTimer) window.clearInterval(resumeTimer);
  pauseTimer = resumeTimer = undefined;
  const cancel = onCancel;
  onCancel = undefined;
  if (ttsSupported) safely(() => synth?.cancel());
  if (cancel) safely(cancel);
}

const sleep = (ms: number) => new Promise<void>(resolve => { pauseTimer = window.setTimeout(resolve, ms); });

export function speak(text: string, settings: VoiceSettings, done?: () => void, failed?: () => void, cancelled?: () => void) {
  stopSpeaking();
  if (!ttsSupported || !synth || !text) { failed?.(); return; }
  safely(() => document.querySelectorAll("audio").forEach(player => player.pause()));
  const mine = generation;
  onCancel = cancelled;
  const finish = (callback?: () => void) => {
    if (mine !== generation) return;
    onCancel = undefined;
    if (resumeTimer) window.clearInterval(resumeTimer);
    resumeTimer = undefined;
    if (callback) safely(callback);
  };
  // Chrome sometimes stalls long speech; nudging resume keeps it moving.
  resumeTimer = window.setInterval(() => {
    if (mine !== generation) return;
    try { if (synth.speaking && !synth.paused) synth.resume(); }
    catch { onCancel = undefined; stopSpeaking(); failed?.(); }
  }, 5000);

  void (async () => {
    await waitForVoices();
    if (mine !== generation) return;
    const seed = settings.castSeed ?? "";
    const cast = pickCast(settings.accent, seed);
    const member = settings.speaker ? cast[settings.speaker] : undefined;
    const voice = member?.voice ?? pickCast(settings.accent, "").A.voice;
    const { pitch, rateFactor } = timbre(settings.speaker, cast.distinct, seed);
    const baseRate = settings.rate * rateFactor;
    // A lone word or short phrase is pronunciation practice: keep it clear
    // and steady instead of acting it out.
    const plain = !/[.!?…]/.test(text) && text.trim().split(/\s+/).length <= 3;
    const segments = plain ? [{ text: text.trim(), end: "", first: true, last: true, sentence: text }] : segmentize(text);
    for (const [index, segment] of segments.entries()) {
      if (mine !== generation) return;
      const shape = plain ? { pitch, rate: clamp(baseRate, 0.5, 1.6), pause: 0 } : prosody(segment, pitch, baseRate, index);
      const spoken = segment.text.replace(/\bRoom (\d)(\d)(\d)\b/g, "Room $1 oh $3");
      const failedSegment = await new Promise<boolean>(resolve => {
        const utterance = new SpeechSynthesisUtterance(spoken);
        utterance.lang = voice?.lang ?? (settings.accent === "uk" ? "en-GB" : "en-US");
        if (voice) utterance.voice = voice;
        utterance.pitch = shape.pitch;
        utterance.rate = shape.rate;
        let settled = false;
        const settle = (bad: boolean) => { if (!settled) { settled = true; window.clearTimeout(watchdog); resolve(bad); } };
        // Some browsers drop the end event; never let a line hang forever.
        const watchdog = window.setTimeout(() => settle(false), Math.max(6000, spoken.length / (shape.rate * 8) * 1000 + 5000));
        utterance.onend = () => settle(false);
        utterance.onerror = event => settle(event?.error !== "interrupted" && event?.error !== "canceled");
        try { synth.speak(utterance); } catch { settle(true); }
      });
      if (mine !== generation) return;
      if (failedSegment) { finish(failed); return; }
      const pause = index === segments.length - 1 ? settings.pauseAfterMs ?? 0 : shape.pause;
      if (pause > 0) await sleep(pause);
    }
    finish(done);
  })().catch(() => finish(failed));
}

function releaseTracks(stream?: MediaStream) {
  safely(() => stream?.getTracks().forEach(track => safely(() => track.stop())));
}

export function useRecorder() {
  const [state, setState] = useState<"idle" | "requesting" | "recording" | "saving">("idle");
  const [audioUrl, setAudioUrl] = useState("");
  const [error, setError] = useState("");
  const [denied, setDenied] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const generation = useRef(0);
  useEffect(() => () => {
    generation.current++;
    const current = recorder.current;
    safely(() => { if (current?.state === "recording") current.stop(); });
    releaseTracks(safely(() => current?.stream));
  }, []);
  useEffect(() => () => { if (audioUrl) safely(() => URL.revokeObjectURL(audioUrl)); }, [audioUrl]);

  async function start() {
    if (!recordingSupported) { setError("此设备不支持录音，请直接跟读。"); return; }
    stopSpeaking();
    setError("");
    setAudioUrl("");
    setState("requesting");
    const request = ++generation.current;
    let stream: MediaStream | undefined;
    const release = () => releaseTracks(stream);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (request !== generation.current) { release(); return; }
      const media = new MediaRecorder(stream);
      recorder.current = media;
      const chunks: Blob[] = [];
      media.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
      media.onstop = () => {
        release();
        if (request !== generation.current) return;
        const url = chunks.length && safely(() => URL.createObjectURL(new Blob(chunks, { type: media.mimeType })));
        if (url) setAudioUrl(url);
        else setError("没有录到声音，请再试一次。");
        setState("idle");
      };
      media.onerror = () => {
        release();
        if (request !== generation.current) return;
        setState("idle"); setError("录音中断，请重试。");
      };
      media.start();
      setState("recording");
    } catch (reason) {
      release();
      if (request === generation.current) {
        setDenied(!!safely(() => reason instanceof DOMException && reason.name === "NotAllowedError"));
        setError("无法使用麦克风，请检查权限或直接跟读。");
        setState("idle");
      }
    }
  }
  function stop() {
    const current = recorder.current;
    try {
      if (!current || current.state !== "recording") throw new Error();
      setState("saving");
      current.stop();
    } catch {
      generation.current++;
      releaseTracks(safely(() => current?.stream));
      setState("idle");
      setError("录音中断，请重试。");
    }
  }
  return { state, start, stop, audioUrl, error, denied };
}

interface Recognition {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: () => void;
  onend: () => void;
}
type Recognizer = new () => Recognition;
const browser = globalThis as unknown as { SpeechRecognition?: Recognizer; webkitSpeechRecognition?: Recognizer };
const Engine = safely(() => browser.SpeechRecognition) ?? safely(() => browser.webkitSpeechRecognition);
export const checkSupported = typeof Engine === "function";

export function useSpeechCheck(target: string, accent: VoiceSettings["accent"] = "us") {
  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<Recognition | null>(null);
  useEffect(() => () => { safely(() => current.current?.abort()); }, [target]);
  function start() {
    if (!Engine) return;
    stopSpeaking();
    setTranscript("");
    setError("");
    const failed = () => { setError("未能识别，请检查麦克风或自行对比发音。"); setListening(false); };
    try {
      const check = new Engine();
      current.current = check;
      check.lang = accent === "us" ? "en-US" : "en-GB";
      check.onresult = event => {
        const result = safely(() => event.results[0]?.[0]?.transcript);
        if (typeof result === "string") setTranscript(result);
        else failed();
      };
      check.onerror = failed;
      check.onend = () => setListening(false);
      setListening(true);
      check.start();
    } catch { failed(); }
  }
  const tokens = (line: string) => typeof line === "string" ? line.toLowerCase().match(/[a-z']+/g) ?? [] : [];
  const expected = tokens(target);
  const heard = new Set(tokens(transcript));
  const score = Math.round(100 * expected.filter(word => heard.has(word)).length / Math.max(1, expected.length));
  return { start, transcript, listening, error, score };
}

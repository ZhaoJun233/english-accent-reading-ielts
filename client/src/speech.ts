import { useEffect, useRef, useState } from "react";

export type VoiceSettings = { accent: "us" | "uk"; rate: number };
export const ttsSupported = typeof window !== "undefined" && !!window.speechSynthesis && !!window.SpeechSynthesisUtterance;
export const recordingSupported = typeof MediaRecorder !== "undefined" && !!globalThis.navigator?.mediaDevices?.getUserMedia;
let active: SpeechSynthesisUtterance | undefined;
let onCancel: (() => void) | undefined;

export function stopSpeaking() {
  if (!ttsSupported) return;
  active = undefined;
  const cancel = onCancel;
  onCancel = undefined;
  window.speechSynthesis.cancel();
  cancel?.();
}

export function speak(text: string, { accent, rate }: VoiceSettings, done?: () => void, failed?: () => void, cancelled?: () => void) {
  stopSpeaking();
  if (!ttsSupported) { failed?.(); return; }
  const synth = window.speechSynthesis;
  document.querySelectorAll("audio").forEach(player => player.pause());
  const utterance = new SpeechSynthesisUtterance(text);
  active = utterance;
  onCancel = cancelled;
  utterance.lang = accent === "uk" ? "en-GB" : "en-US";
  utterance.rate = rate;
  const voice = synth.getVoices().find(item => item.lang.replace("_", "-").toLowerCase() === utterance.lang.toLowerCase());
  if (voice) utterance.voice = voice;
  const complete = (callback?: () => void) => {
    if (active !== utterance) return;
    active = undefined;
    onCancel = undefined;
    callback?.();
  };
  utterance.onend = () => complete(done);
  utterance.onerror = () => complete(failed);
  try { synth.speak(utterance); } catch { complete(failed); }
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
    if (current?.state === "recording") current.stop();
    current?.stream.getTracks().forEach(track => track.stop());
  }, []);
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);

  async function start() {
    if (!recordingSupported) { setError("此设备不支持录音，请直接跟读。"); return; }
    stopSpeaking();
    setError("");
    setAudioUrl("");
    setState("requesting");
    const request = ++generation.current;
    let stream: MediaStream | undefined;
    const release = () => stream?.getTracks().forEach(track => track.stop());
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (request !== generation.current) { release(); return; }
      const media = new MediaRecorder(stream);
      recorder.current = media;
      const chunks: Blob[] = [];
      media.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      media.onstop = () => {
        release();
        if (request !== generation.current) return;
        if (chunks.length) setAudioUrl(URL.createObjectURL(new Blob(chunks, { type: media.mimeType })));
        else setError("没有录到声音，请再试一次。");
        setState("idle");
      };
      media.onerror = () => { release(); setState("idle"); setError("录音中断，请重试。"); };
      media.start();
      setState("recording");
    } catch (reason) {
      release();
      if (request === generation.current) {
        setDenied(reason instanceof DOMException && reason.name === "NotAllowedError");
        setError("无法使用麦克风，请检查权限或直接跟读。");
        setState("idle");
      }
    }
  }
  function stop() {
    if (recorder.current?.state === "recording") {
      setState("saving");
      recorder.current.stop();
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
const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
export const checkSupported = !!Engine;

export function useSpeechCheck(target: string, accent: VoiceSettings["accent"] = "us") {
  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<Recognition | null>(null);
  useEffect(() => () => { current.current?.abort(); }, [target]);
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
      check.onresult = event => setTranscript(event.results[0]?.[0]?.transcript ?? "");
      check.onerror = failed;
      check.onend = () => setListening(false);
      setListening(true);
      check.start();
    } catch { failed(); }
  }
  const tokens = (line: string) => line.toLowerCase().match(/[a-z']+/g) ?? [];
  const expected = tokens(target);
  const heard = new Set(tokens(transcript));
  const score = Math.round(100 * expected.filter(word => heard.has(word)).length / Math.max(1, expected.length));
  return { start, transcript, listening, error, score };
}

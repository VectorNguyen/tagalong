"use client";
import { useEffect, useRef, useState } from "react";
import { Icon, cx } from "./ui";
import { getLang, tr } from "@/i18n";

// Minimal typing for the Web Speech API (Chrome, Edge, Safari 14.5+; not Firefox).
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<
          ArrayLike<{ transcript: string }> & { isFinal: boolean }
        >;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function recognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Tap to talk instead of typing. Spoken words are appended to `value` live;
 * tap again (or stop talking) to finish. Hidden on browsers without speech recognition.
 */
export function VoiceButton({
  value,
  onChange,
  onError,
}: {
  value: string;
  onChange: (v: string) => void;
  onError?: (msg: string) => void;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const base = useRef("");

  useEffect(() => setSupported(!!recognitionCtor()), []);
  useEffect(() => () => rec.current?.stop(), []);

  function start() {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = getLang() === "en" ? "en-US" : "vi-VN";
    r.interimResults = true;
    r.continuous = true;
    base.current = value.trim() ? value.trim() + " " : "";
    r.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++)
        text += e.results[i][0].transcript;
      onChange((base.current + text).slice(0, 600));
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed")
        onError?.(
          tr("Hãy cho phép dùng micro trong cài đặt trình duyệt để nói."),
        );
      else if (e.error !== "no-speech" && e.error !== "aborted")
        onError?.(tr("Không nghe được, thử nói lại nhé."));
    };
    r.onend = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  }

  if (!supported) return null;
  return (
    <button
      type="button"
      onClick={() => (listening ? rec.current?.stop() : start())}
      aria-label={listening ? tr("Dừng ghi âm") : tr("Nói thay vì gõ")}
      aria-pressed={listening}
      className={cx(
        "flex h-10 w-10 items-center justify-center rounded-full transition-colors",
        listening
          ? "animate-pulse bg-danger text-white"
          : "bg-surface-high text-lime",
      )}
    >
      <Icon name={listening ? "stop" : "mic"} className="text-[22px]" />
    </button>
  );
}

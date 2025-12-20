// app/components/game/RecorderPanel.tsx
"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
    onFinish?: (data: {audio: Blob}) => void;
    onPhaseChange?: (phase: "recording" | "ready") => void;
};


export default function RecorderPanel({ onFinish, onPhaseChange }: Props) {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);

  // マイク取得
  useEffect(() => {
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then(setStream);

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function startRecording() {
    if (!stream) return;

    chunksRef.current = [];
    const recorder = new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      chunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      const audio = new Blob(chunksRef.current, {
        type: "audio/webm",
      });
      setAudioBlob(audio);
    };

    recorder.start();
    setRecording(true);
    onPhaseChange?.("recording");
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    setRecording(false);
    onPhaseChange?.("ready");
  }

  function finish() {
    if (audioBlob) {
      onFinish?.({ audio: audioBlob });
      setAudioBlob(null);
    }
  }

  return (
    <div style={{ marginTop: 16 }}>
      {!recording ? (
        <button onClick={startRecording}>🎤 録音開始</button>
      ) : (
        <button onClick={stopRecording}>⏹ 録音停止</button>
      )}

      <button
        onClick={finish}
        disabled={!audioBlob}
        style={{ marginLeft: 8 }}
      >
        完了
      </button>
    </div>
  );
}

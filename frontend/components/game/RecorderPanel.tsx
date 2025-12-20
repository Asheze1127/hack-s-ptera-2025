// app/components/game/RecorderPanel.tsx
"use client";

import {useEffect, useRef, useState} from "react";
import {Mic, Square, Check} from "lucide-react";

type Props = {
    onFinish?: (data: {audio: Blob}) => void;
    onPhaseChange?: (phase: "recording" | "ready") => void;
};

export default function RecorderPanel({onFinish, onPhaseChange}: Props) {
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);

    const [stream, setStream] = useState<MediaStream | null>(null);
    const [recording, setRecording] = useState(false);
    const [audioBlob, setAudioBlob] = useState<Blob | null>(null);

    const [error, setError] = useState<string | null>(null);

    // マイク取得
    useEffect(() => {
        navigator.mediaDevices
            .getUserMedia({audio: true})
            .then(setStream)
            .catch((err) => {
                console.error("Microphone access failed:", err);
                setError("マイクの使用が許可されていません");
            });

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
            onFinish?.({audio: audioBlob});
            setAudioBlob(null);
        }
    }

    return (
        <div className="flex flex-col items-center gap-4 w-full">
            <div className="relative">
                {error ? (
                    <div className="text-red-500 font-bold text-xs text-center border-2 border-red-500 p-2 bg-red-100 rounded-lg max-w-[150px]">
                        {error}
                    </div>
                ) : (
                    <>
                        {recording && (
                            <div className="absolute inset-0 rounded-full border-4 border-black bg-red-500 animate-ping opacity-20" />
                        )}
                        {!recording ? (
                            <button
                                onClick={startRecording}
                                className="w-16 h-16 rounded-full bg-white border-4 border-black text-black flex items-center justify-center shadow-[4px_4px_0_0_black] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_black] active:translate-x-0 active:translate-y-0 active:shadow-[2px_2px_0_0_black] transition-all"
                            >
                                <Mic className="w-7 h-7 stroke-3" />
                            </button>
                        ) : (
                            <button
                                onClick={stopRecording}
                                className="relative z-10 w-16 h-16 rounded-full bg-red-500 border-4 border-black text-white flex items-center justify-center shadow-[4px_4px_0_0_black] hover:scale-105 active:scale-95 transition-all"
                            >
                                <Square className="w-7 h-7 fill-current stroke-3" />
                            </button>
                        )}
                    </>
                )}
            </div>

            <div className="h-6">
                {recording && (
                    <div className="cartoon-border bg-white px-2 py-0.5 flex items-center gap-1">
                        <div className="w-2 h-2 bg-red-500 rounded-full border border-black animate-pulse" />
                        <span className="text-black font-black text-[10px] uppercase">
                            録音中！
                        </span>
                    </div>
                )}
            </div>

            <button
                onClick={finish}
                disabled={!audioBlob}
                className={`
            cartoon-btn px-6 py-2 flex items-center gap-2
            ${
                audioBlob
                    ? "bg-accent text-black hover:bg-cyan-300"
                    : "bg-gray-300 text-gray-500 cursor-not-allowed shadow-none border-gray-400"
            }
        `}
            >
                <Check className="w-5 h-5 stroke-4" />
                <span className="uppercase tracking-wider text-sm">送信！</span>
            </button>
        </div>
    );
}

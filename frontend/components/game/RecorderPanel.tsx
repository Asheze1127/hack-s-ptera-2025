// app/components/game/RecorderPanel.tsx
"use client";

import {useEffect, useRef, useState} from "react";
import {Mic, Square, Check} from "lucide-react";

type Props = {
    onFinish?: (data: {audio: Blob; image?: Blob}) => void;
    onPhaseChange?: (phase: "recording" | "ready") => void;
    disabled?: boolean;
};

export default function RecorderPanel({
    onFinish,
    onPhaseChange,
    disabled,
}: Props) {
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [stream, setStream] = useState<MediaStream | null>(null);
    const [recording, setRecording] = useState(false);
    const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
    const [imageBlob, setImageBlob] = useState<Blob | null>(null);

    const [error, setError] = useState<string | null>(null);

    // Get Microphone and Camera
    useEffect(() => {
        navigator.mediaDevices
            .getUserMedia({audio: true, video: true})
            .then(setStream)
            .catch((err) => {
                console.error("Media access failed:", err);
                setError("カメラ・マイクの使用が許可されていません");
            });
    }, []);

    // Attach stream to video element
    useEffect(() => {
        if (stream && videoRef.current) {
            videoRef.current.srcObject = stream;
        }
        return () => {
            stream?.getTracks().forEach((t) => t.stop());
        };
    }, [stream]);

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
        captureImage();
    }

    function captureImage() {
        if (!stream || !canvasRef.current || !videoRef.current) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        // Horizontal flip for self-view consistency
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(video, -canvas.width, 0);
        ctx.restore();

        canvas.toBlob(
            (blob) => {
                if (blob) setImageBlob(blob);
            },
            "image/jpeg",
            0.8,
        );
    }

    function finish() {
        if (audioBlob) {
            onFinish?.({audio: audioBlob, image: imageBlob || undefined});
            setAudioBlob(null);
            setImageBlob(null);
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
                        {/* Video Preview */}
                        <div className="w-64 h-48 bg-black rounded-lg overflow-hidden border-4 border-black shadow-[4px_4px_0_0_black] relative mb-4">
                            <video
                                ref={videoRef}
                                autoPlay
                                playsInline
                                muted
                                className="w-full h-full object-cover transform scale-x-[-1]"
                            />
                            {imageBlob && !recording && (
                                <div className="absolute inset-0 bg-black/50 flex items-center justify-center animate-in fade-in duration-300">
                                    <Check className="w-12 h-12 text-white drop-shadow-md" />
                                </div>
                            )}

                            {/* Recording Indicator Overlay */}
                            {recording && (
                                <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-red-500 border-2 border-white animate-pulse shadow-md" />
                            )}
                        </div>
                        <canvas
                            ref={canvasRef}
                            className="hidden"
                        />

                        <div className="flex justify-center gap-4">
                            {!recording ? (
                                <button
                                    onClick={startRecording}
                                    disabled={!stream || disabled}
                                    className="w-16 h-16 rounded-full bg-white border-4 border-black text-black flex items-center justify-center shadow-[4px_4px_0_0_black] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_black] active:translate-x-0 active:translate-y-0 active:shadow-[2px_2px_0_0_black] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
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
                        </div>
                    </>
                )}
            </div>

            <div className="h-6">
                {recording && (
                    <div className="cartoon-border bg-white px-2 py-0.5 flex items-center gap-1">
                        <div className="w-2 h-2 bg-red-500 rounded-full border border-black animate-pulse" />
                        <span className="text-black font-comic text-[10px] uppercase">
                            REC
                        </span>
                    </div>
                )}
            </div>

            <button
                onClick={finish}
                disabled={!audioBlob || disabled}
                className={`
            cartoon-btn px-6 py-2 flex items-center gap-2
            ${
                audioBlob && !disabled
                    ? "bg-accent text-black hover:bg-cyan-300"
                    : "bg-gray-300 text-gray-500 cursor-not-allowed shadow-none border-gray-400"
            }
        `}
            >
                <Check className="w-5 h-5 stroke-4" />
                <span className="uppercase tracking-wider font-comic font-light text-sm">送信！</span>
            </button>
        </div>
    );
}

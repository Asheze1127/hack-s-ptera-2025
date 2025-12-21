import {useEffect, useRef, useState} from "react";
import {Mic, Square, Check} from "lucide-react";
import {FaceCapture, FaceCaptureHandle} from "../FaceCapture";
import {evaluateTurn} from "@/services/llmEvaluator";
import {calculateVoiceCoef} from "@/services/audioVoiceCoef";

type Props = {
    onFinish?: (data: {
        audio: Blob;
        image?: Blob;
        evaluation?: any;
        voice_coef?: number;
        voiceDebug?: any;
    }) => void;
    onPhaseChange?: (phase: "recording" | "ready") => void;
    disabled?: boolean;
    roomId: string;
    playerUuid: string;
    turnId: string;
    countNumber: string;
};

export default function RecorderPanel({
    onFinish,
    onPhaseChange,
    disabled,
    roomId,
    playerUuid,
    turnId,
    countNumber,
}: Props) {
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    // FaceCapture Ref
    const faceRef = useRef<FaceCaptureHandle>(null);

    const [stream, setStream] = useState<MediaStream | null>(null);
    const [recording, setRecording] = useState(false);
    const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
    const [imageBlob, setImageBlob] = useState<Blob | null>(null);
    const [isEvaluating, setIsEvaluating] = useState(false);

    const [error, setError] = useState<string | null>(null);

    // Get Microphone (Camera handled by FaceCapture)
    useEffect(() => {
        navigator.mediaDevices
            .getUserMedia({audio: true})
            .then(setStream)
            .catch((err) => {
                console.error("Media access failed:", err);
                setError("マイクの使用が許可されていません");
            });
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

        // Start Face Batch
        faceRef.current?.startCapture();

        setRecording(true);
        onPhaseChange?.("recording");
    }

    function stopRecording() {
        mediaRecorderRef.current?.stop();

        // Stop Face Batch (Uploads automatically)
        faceRef.current?.stopCapture();

        setRecording(false);
        onPhaseChange?.("ready");
    }

    async function finish() {
        if (audioBlob) {
            setIsEvaluating(true);
            try {
                // Calculate voice coefficient
                console.log("🎤 Calculating voice coefficient...");
                const {voice_coef, debug} = await calculateVoiceCoef(audioBlob);
                console.log("✅ Voice coef:", voice_coef, "Debug:", debug);

                // Trigger AI Evaluation
                const evaluation = await evaluateTurn(
                    roomId,
                    playerUuid,
                    turnId,
                    countNumber,
                );

                onFinish?.({
                    audio: audioBlob,
                    image: imageBlob || undefined,
                    evaluation,
                    voice_coef,
                    voiceDebug: debug,
                });
            } catch (e) {
                console.error("Evaluation failed", e);
                // Fallback: calculate voice coef even if evaluation fails
                try {
                    const {voice_coef, debug} =
                        await calculateVoiceCoef(audioBlob);
                    onFinish?.({
                        audio: audioBlob,
                        image: imageBlob || undefined,
                        voice_coef,
                        voiceDebug: debug,
                    });
                } catch (voiceError) {
                    console.error("Voice coef calculation failed", voiceError);
                    // Ultimate fallback
                    onFinish?.({
                        audio: audioBlob,
                        image: imageBlob || undefined,
                    });
                }
            } finally {
                setIsEvaluating(false);
                setAudioBlob(null);
                setImageBlob(null);
            }
        }
    }

    return (
        <div className="flex flex-col items-center gap-4 w-full">
            <div className="relative">
                {error ? (
                    <div className="text-red-500 font-bold text-xs text-center border-2 border-red-500 p-2 bg-red-100 rounded-lg max-w-40">
                        {error}
                    </div>
                ) : (
                    <>
                        {/* Video Preview using FaceCapture */}
                        <div className="w-64 h-48 bg-black rounded-lg overflow-hidden border-4 border-black shadow-[4px_4px_0_0_black] relative mb-4">
                            <FaceCapture
                                ref={faceRef}
                                roomId={roomId}
                                playerUuid={playerUuid}
                                turnId={turnId}
                                countNumber={countNumber}
                                mode="batch"
                                className="w-full h-full"
                                onBatchComplete={(blobs) => {
                                    // Use the first image as thumbnail/result
                                    if (blobs.length > 0) {
                                        setImageBlob(blobs[0]);
                                    }
                                }}
                            />

                            {/* Recording Indicator Overlay */}
                            {recording && (
                                <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-red-500 border-2 border-white animate-pulse shadow-md" />
                            )}
                        </div>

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
                disabled={!audioBlob || disabled || isEvaluating}
                className={`
            cartoon-btn px-6 py-2 flex items-center gap-2
            ${
                audioBlob && !disabled && !isEvaluating
                    ? "bg-accent text-black hover:bg-cyan-300"
                    : "bg-gray-300 text-gray-500 cursor-not-allowed shadow-none border-gray-400"
            }
        `}
            >
                {isEvaluating ? (
                    <span className="animate-pulse">AI審査中...</span>
                ) : (
                    <>
                        <Check className="w-5 h-5 stroke-4" />
                        <span className="uppercase tracking-wider font-comic font-light text-sm">
                            送信！ & AI審査
                        </span>
                    </>
                )}
            </button>
        </div>
    );
}

import { TurnRecord } from "@/app/lib/types";
import { ArrowRight, Star, Volume2 } from "lucide-react";
import { convertEmojiCodes } from "@/app/lib/emojiConverter";

type Props = {
    record: TurnRecord;
    onNext: () => void;
};

export default function TurnResultOverlay({ record, onNext }: Props) {
    const { evaluation, score, voice_coef, voiceDebug } = record;

    console.log("🎨 TurnResultOverlay received:", { evaluation, score, voice_coef, voiceDebug });

    // evaluation.score = face score (0-100 from LLM)
    // score = final score (already calculated as face_score + voice_bonus)
    // voice_coef = voice bonus points (0-10)
    const comment = evaluation?.comment || "評価データなし";
    const faceScore = evaluation?.score ?? 50; // LLMの顔スコア
    const finalScore = score; // 最終スコア（face_score + voice_bonus）
    const voiceBonus = voice_coef ?? 0; // 声ボーナス（0-10点）

    console.log("🎨 Display values:", { faceScore, voiceBonus, finalScore });


    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 animate-in fade-in duration-300">
            <div className="cartoon-card bg-white max-w-md w-full mx-4 p-8 flex flex-col items-center gap-6 relative">

                {/* Header */}
                <h2 className="font-comic text-2xl font-bold uppercase border-b-4 border-black pb-2 text-center w-full">
                    AI 審査結果
                </h2>

                {/* Score Breakdown */}
                <div className="w-full space-y-3">
                    {/* Face Score */}
                    <div className="flex items-center justify-between p-3 bg-blue-50 border-2 border-black rounded">
                        <span className="font-bold text-sm">顔スコア:</span>
                        <span className="font-black text-xl">{faceScore.toFixed(1)}</span>
                    </div>

                    {/* Voice Bonus */}
                    <div className="flex items-center justify-between p-3 bg-pink-50 border-2 border-black rounded">
                        <div className="flex items-center gap-2">
                            <Volume2 className="w-5 h-5" />
                            <span className="font-bold text-sm">声ボーナス:</span>
                        </div>
                        <span className="font-black text-xl">+{voiceBonus.toFixed(1)}</span>
                    </div>

                    {/* Final Score */}
                    <div className="flex flex-col items-center gap-2 p-4 bg-yellow-50 border-4 border-black rounded-lg">
                        <span className="text-xs font-bold text-gray-500 uppercase">Final Score</span>
                        <div className="relative">
                            <Star className="w-20 h-20 text-yellow-400 fill-current drop-shadow-[4px_4px_0_black]" />
                            <span className="absolute inset-0 flex items-center justify-center font-black text-2xl font-comic text-black">
                                {finalScore.toFixed(1)}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Comment Bubble */}
                <div className="relative bg-blue-100 border-4 border-black p-4 rounded-2xl shadow-[4px_4px_0_0_black] w-full">
                    <div className="absolute -top-3 -left-3 bg-white border-2 border-black px-2 py-0.5 text-xs font-bold transform -rotate-6">
                        宇宙アホ代表
                    </div>
                    <p className="font-medium text-lg text-center leading-relaxed">
                        {convertEmojiCodes(comment)}
                    </p>
                    {/* Tail */}
                    <div className="absolute -bottom-4 left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-[16px] border-l-transparent border-t-[16px] border-t-black border-r-[16px] border-r-transparent"></div>
                    <div className="absolute -bottom-[10px] left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-[12px] border-l-transparent border-t-[12px] border-t-blue-100 border-r-[12px] border-r-transparent"></div>
                </div>

                {/* Debug Info (Development) */}
                {voiceDebug && process.env.NODE_ENV === 'development' && (
                    <details className="w-full text-xs">
                        <summary className="cursor-pointer font-bold text-gray-500">デバッグ情報</summary>
                        <div className="mt-2 p-2 bg-gray-100 border border-gray-300 rounded font-mono text-xs space-y-1">
                            <div>RMS: {voiceDebug.rms_mean.toFixed(4)}</div>
                            <div>Centroid: {voiceDebug.centroid_hz.toFixed(1)} Hz</div>
                            <div>S_vol: {voiceDebug.S_vol.toFixed(3)}</div>
                            <div>S_high: {voiceDebug.S_high.toFixed(3)}</div>
                            <div>S_voice: {voiceDebug.S_voice.toFixed(3)}</div>
                        </div>
                    </details>
                )}

                {/* Next Button */}
                <button
                    onClick={onNext}
                    className="cartoon-btn w-full py-4 bg-accent text-black flex items-center justify-center gap-2 hover:bg-cyan-300 transition-transform hover:-translate-y-1 active:translate-y-0"
                >
                    <span className="font-bold text-lg uppercase">次へ</span>
                    <ArrowRight className="w-6 h-6 stroke-3" />
                </button>
            </div>
        </div>
    );
}

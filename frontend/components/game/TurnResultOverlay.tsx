import { TurnRecord } from "@/app/lib/types";
import { ArrowRight, Star } from "lucide-react";
import { convertEmojiCodes } from "@/app/lib/emojiConverter";

type Props = {
    record: TurnRecord;
    onNext: () => void;
};

export default function TurnResultOverlay({ record, onNext }: Props) {
    const { evaluation, score } = record;

    // Evaluation might be null if failed, fallback to basic score
    const comment = evaluation?.comment || "評価データなし";
    const displayScore = evaluation?.score ?? score;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 animate-in fade-in duration-300">
            <div className="cartoon-card bg-white max-w-md w-full mx-4 p-8 flex flex-col items-center gap-6 relative">

                {/* Header */}
                <h2 className="font-comic text-2xl font-bold uppercase border-b-4 border-black pb-2 text-center w-full">
                    AI 審査結果
                </h2>

                {/* Score */}
                <div className="flex flex-col items-center gap-2">
                    <span className="text-sm font-bold text-gray-500 uppercase">Score</span>
                    <div className="relative">
                        <Star className="w-24 h-24 text-yellow-400 fill-current drop-shadow-[5px_5px_0_black]" />
                        <span className="absolute inset-0 flex items-center justify-center font-black text-3xl font-comic text-black">
                            {displayScore}
                        </span>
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

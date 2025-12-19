import React from "react";
import {Mic, Cpu} from "lucide-react";
import {JudgingState} from "../../utils/types";

interface JudgingOverlayProps {
    state: JudgingState | null;
}

const JudgingOverlay: React.FC<JudgingOverlayProps> = ({state}) => {
    if (!state) return null;

    return (
        <div className="absolute inset-0 bg-white/90 backdrop-blur-md z-30 flex flex-col items-center justify-center animate-in fade-in duration-200">
            {state.type === "listening" && (
                <>
                    <div className="bg-red-600 text-white text-4xl font-black px-12 py-6 rounded-full animate-bounce shadow-xl mb-8 border-8 border-double border-white">
                        \ \ アホ演技中！ / /
                    </div>
                    <Mic className="w-32 h-32 text-gray-800 animate-pulse mb-4" />
                    <p className="text-xl font-bold text-gray-500">
                        音量・表情・恥じらいを測定中...
                    </p>
                </>
            )}
            {state.type === "analyzing" && (
                <>
                    <Cpu className="w-32 h-32 text-blue-600 animate-spin mb-8" />
                    <h2 className="text-4xl font-black text-blue-900 mb-2">
                        AI判定中...
                    </h2>
                    <div className="bg-gray-100 p-6 rounded-xl border-2 border-gray-200 w-80">
                        <div className="flex justify-between font-bold mb-2">
                            声量 <span className="text-green-600">OK</span>
                        </div>
                        <div className="flex justify-between font-bold mb-2">
                            表情筋{" "}
                            <span className="text-green-600">崩壊中</span>
                        </div>
                        <div className="flex justify-between font-bold">
                            理性 <span className="text-red-600">消失</span>
                        </div>
                    </div>
                </>
            )}
            {state.type === "result" && (
                <div className="text-center animate-in zoom-in duration-300">
                    <div className="text-2xl font-bold text-gray-400 mb-2">
                        JUDGE RESULT
                    </div>
                    <div className="text-9xl font-black text-red-600 drop-shadow-[5px_5px_0_rgba(0,0,0,0.2)] mb-4 transform -rotate-6">
                        {state.score}
                        <span className="text-4xl text-gray-800 ml-2">点</span>
                    </div>
                    <div className="bg-yellow-100 border-4 border-yellow-400 text-yellow-900 p-8 rounded-3xl max-w-2xl mx-auto shadow-xl relative">
                        <div className="absolute -top-5 left-1/2 transform -translate-x-1/2 bg-yellow-400 text-black px-4 py-1 font-bold rounded-full border-2 border-white">
                            AIの一言
                        </div>
                        <p className="text-3xl font-black leading-relaxed">
                            "{state.comment}"
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default JudgingOverlay;

import React from "react";
import {Trophy} from "lucide-react";
import Button from "../ui/Button";
import {GameState} from "../../utils/types";

interface ResultOverlayProps {
    gameState: GameState;
    onRetry: () => void;
    onBack: () => void;
}

const ResultOverlay: React.FC<ResultOverlayProps> = ({
    gameState,
    onRetry,
    onBack,
}) => {
    // winnerがnullでないことを前提とするか、安全にアクセスする
    const winner =
        gameState.winner !== null ? gameState.players[gameState.winner] : null;

    return (
        <div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center p-8 animate-in zoom-in duration-300">
            <Trophy className="w-40 h-40 text-yellow-400 drop-shadow-lg mb-6" />
            <h2 className="text-5xl font-black mb-4 text-gray-900">WINNER</h2>
            <div className="text-7xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-yellow-500 mb-8 drop-shadow-sm">
                {winner?.name}
            </div>

            <div className="grid grid-cols-2 gap-8 mb-8 w-full max-w-2xl">
                {gameState.players.map((p, i) => (
                    <div
                        key={p.id}
                        className={`p-6 rounded-2xl text-center border-4 ${i === gameState.winner ? "bg-yellow-50 border-yellow-400 shadow-xl scale-105" : "bg-gray-50 border-gray-200 grayscale"}`}
                    >
                        <div className="text-xl font-bold mb-2">{p.name}</div>
                        <div className="text-5xl font-black text-gray-800">
                            {p.score.toFixed(1)}
                        </div>
                        <div className="text-sm font-bold text-gray-400">
                            Total Baka Score
                        </div>
                    </div>
                ))}
            </div>

            <div className="bg-black text-white p-6 rounded-xl mb-8 text-center max-w-lg shadow-xl transform rotate-1">
                <div className="font-bold text-yellow-400 text-sm mb-1">
                    勝敗の決め手
                </div>
                <span className="text-xl font-bold">{gameState.winReason}</span>
            </div>

            <div className="flex gap-4">
                <Button
                    onClick={onRetry}
                    size="large"
                    variant="primary"
                >
                    もう一度やる
                </Button>
                <Button
                    onClick={onBack}
                    size="large"
                    variant="secondary"
                >
                    タイトルへ
                </Button>
            </div>
        </div>
    );
};

export default ResultOverlay;

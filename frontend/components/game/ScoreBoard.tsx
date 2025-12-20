// app/components/game/ScoreBoard.tsx
type Props = {
    currentCount: number;
    scores: {
        p1: number;
        p2: number;
    };
    playerNames?: {
        p1: string;
        p2: string;
    };
};

export default function ScoreBoard({
    currentCount,
    scores,
    playerNames = {p1: "プレイヤー 1", p2: "プレイヤー 2"},
}: Props) {
    return (
        <div className="flex flex-col gap-2">
            {/* Main Counter */}
            <div className="cartoon-card p-4 flex flex-col items-center justify-center bg-white relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-4 bg-black/10" />
                <h3 className="font-comic font-black text-lg uppercase tracking-widest mb-1 border-b-2 border-dashed border-gray-300">
                    現在の数字
                </h3>
                <div className="text-7xl font-black text-black drop-shadow-[4px_4px_0_var(--secondary)]">
                    {currentCount}
                </div>
            </div>

            {/* Player Scores */}
            <div className="grid grid-cols-2 gap-2">
                <div className="cartoon-card p-2 flex flex-col items-center bg-primary/10">
                    <span className="font-black text-sm mb-1 tracking-tighter border-b-2 border-black max-w-full truncate px-1">
                        {playerNames.p1}
                    </span>
                    <span className="text-xl font-comic font-bold">
                        {scores.p1} pts
                    </span>
                </div>
                <div className="cartoon-card p-2 flex flex-col items-center bg-secondary/10">
                    <span className="font-black text-sm mb-1 tracking-tighter border-b-2 border-black max-w-full truncate px-1">
                        {playerNames.p2}
                    </span>
                    <span className="text-xl font-comic font-bold">
                        {scores.p2} pts
                    </span>
                </div>
            </div>
        </div>
    );
}

// app/components/game/TurnStatus.tsx
type Props = {
    turnPlayer: "p1" | "p2";
    phase: "idle" | "recording" | "ready";
    playerNames?: {
        p1: string;
        p2: string;
    };
};

export default function TurnStatus({
    turnPlayer,
    phase,
    playerNames = {p1: "プレイヤー 1", p2: "プレイヤー 2"},
}: Props) {
    return (
        <div className="cartoon-card p-4 flex items-center justify-between bg-white relative">
            <div className="flex items-center gap-3">
                <div className="font-black text-sm uppercase tracking-wider border-b-2 border-dashed border-gray-400">
                    手番
                </div>
                <div
                    className={`px-4 py-1 rounded-full font-black text-sm border-2 border-black shadow-[2px_2px_0_0_black] ${
                        turnPlayer === "p1"
                            ? "bg-primary text-black"
                            : "bg-secondary text-black"
                    }`}
                >
                    {turnPlayer === "p1" ? playerNames.p1 : playerNames.p2}
                </div>
            </div>

            <div className="flex items-center gap-2">
                <span
                    className={`w-3 h-3 rounded-full border border-black ${
                        phase === "recording"
                            ? "bg-red-500 animate-pulse shadow-[0_0_5px_red]"
                            : "bg-gray-300"
                    }`}
                />
                <span className="text-xs font-black uppercase tracking-tighter">
                    {phase}
                </span>
            </div>
        </div>
    );
}

type Props = {
    turnPlayer: "p1" | "p2";
    phase: "idle" | "recording" | "ready";
};

export default function TurnStatus({turnPlayer, phase}: Props) {
    return (
        <div>
            <strong>Player {turnPlayer === "p1" ? "1" : "2"}</strong>
            <div>
                {phase === "idle" && "準備中"}
                {phase === "recording" && "録音中..."}
                {phase === "ready" && "確定待ち"}
            </div>
        </div>
    );
}

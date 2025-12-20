export type GameResult = {
    id: string;
    timestamp: number;
    winner: "p1" | "p2" | "draw";
    totalTurns: number;
    finalCount: number;
    mode: "local" | "online";
    p1Name?: string;
    p2Name?: string;
    p1Score?: number;
    p2Score?: number;
    myRole?: "p1" | "p2";
};

const HISTORY_KEY = "nabeatsu_history";
const MAX_HISTORY = 10;

export function saveGameResult(result: Omit<GameResult, "id" | "timestamp">) {
    if (typeof window === "undefined") return;

    const newResult: GameResult = {
        ...result,
        id: crypto.randomUUID(),
        timestamp: Date.now(),
    };

    const currentHistory = getGameHistory();
    const newHistory = [newResult, ...currentHistory].slice(0, MAX_HISTORY);

    localStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory));
}

export function getGameHistory(): GameResult[] {
    if (typeof window === "undefined") return [];

    const stored = localStorage.getItem(HISTORY_KEY);
    if (!stored) return [];

    try {
        return JSON.parse(stored);
    } catch {
        return [];
    }
}

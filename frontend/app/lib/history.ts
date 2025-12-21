// This file is no longer used for local storage history.
// History is now fetched directly from Firebase Storage room listings.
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
    roomId?: string;
};

// Kept for type compatibility if needed, but logic removed.
export function saveGameResult(_result: Omit<GameResult, "id" | "timestamp">) {
    // No-op. History is now strictly what is in Firebase Storage.
}

export function getGameHistory(): GameResult[] {
    return [];
}

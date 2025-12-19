export type Player = {
    id: number;
    name: string;
    score: number;
};

export type GameStatus = "idle" | "playing" | "finished";

export type GameState = {
    currentNumber: number;
    currentPlayer: number;
    players: Player[];
    targetNumber: number;
    history: number[];
    status: GameStatus;
    winner: number | null;
    winReason: string;
};

export type RoomStatus = "waiting" | "playing";

export type Room = {
    id: number;
    name: string;
    players: number;
    status: RoomStatus;
};

export type JudgingState = {
    type: "counting" | "listening" | "analyzing" | "result";
    num?: number;
    score?: number;
    comment?: string;
};

export type ViewState = "menu" | "lobby" | "game" | "result";

export type GameMode = "local" | "online";

// app/lib/types.ts
export type Player = "p1" | "p2";

export type TurnRecord = {
    player: Player;
    startCount: number;
    endCount: number;
    advance: number;
    mustBeBaka: boolean;
    score: number;
    voice_coef?: number; // 音声係数（1.0-2.0）
    image?: Blob | string;
    audio?: Blob;
    evaluation?: {
        success: boolean;
        score: number;
        comment: string;
    };
    voiceDebug?: {
        rms_mean: number;
        centroid_hz: number;
        S_vol: number;
        S_high: number;
        S_voice: number;
    };
};

export type GameState = {
    currentCount: number;
    turnPlayer: Player;
    records: TurnRecord[];
    isFinished: boolean;
};

// ===== オンライン対戦用の型 =====

export type RoomStatus = "waiting" | "playing" | "judging" | "finished";

export type OnlinePlayer = {
    uuid: string;
    name: string;
};

export type FirestoreRoom = {
    mode: "online";
    status: RoomStatus;
    players: {
        p1: OnlinePlayer | null;
        p2: OnlinePlayer | null;
    };
    currentCount: number;
    targetCount: number;
    turnPlayer: Player;
    turnIndex: number;
    scores: {
        p1: number;
        p2: number;
    };
    lastEvaluationPath?: string;
    createdAt: any; // Firestore Timestamp
    updatedAt: any; // Firestore Timestamp
};

// app/lib/types.ts
export type Player = "p1" | "p2";

export type TurnRecord = {
    player: Player;
    startCount: number;
    endCount: number;
    advance: number;
    mustBeBaka: boolean;
    score: number;
    image?: Blob | string;
    audio?: Blob;
    evaluation?: {
        success: boolean;
        score: number;
        comment: string;
    };
};

export type GameState = {
    currentCount: number;
    turnPlayer: Player;
    records: TurnRecord[];
    isFinished: boolean;
};

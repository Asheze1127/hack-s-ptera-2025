import {
    collection,
    doc,
    setDoc,
    getDoc,
    updateDoc,
    onSnapshot,
    serverTimestamp,
    Unsubscribe,
} from "firebase/firestore";
import { firestore } from "@/lib/firebase";
import { FirestoreRoom, OnlinePlayer } from "@/app/lib/types";

const ROOMS_COLLECTION = "rooms";

export async function createRoom(
    hostName: string,
    targetCount: number = 20
): Promise<string> {
    const roomId = `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const hostUuid = `player-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    console.log("📝 Creating room document:", roomId);

    const roomData: FirestoreRoom = {
        mode: "online",
        status: "waiting",
        players: {
            p1: {
                uuid: hostUuid,
                name: hostName,
            },
            p2: null,
        },
        currentCount: 0,
        targetCount,
        turnPlayer: "p1",
        turnIndex: 0,
        scores: {
            p1: 0,
            p2: 0,
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };

    try {
        await setDoc(doc(firestore, ROOMS_COLLECTION, roomId), roomData);
        console.log("💾 Room document saved successfully:", roomId);
        return roomId;
    } catch (error) {
        console.error("❌ Error saving room document:", error);
        throw error;
    }
}

/**
 * ルームに参加
 */
export async function joinRoom(
    roomId: string,
    playerName: string
): Promise<{ success: boolean; playerSlot?: "p1" | "p2"; error?: string }> {
    const roomRef = doc(firestore, ROOMS_COLLECTION, roomId);
    const roomSnap = await getDoc(roomRef);

    if (!roomSnap.exists()) {
        return { success: false, error: "Room not found" };
    }

    const room = roomSnap.data() as FirestoreRoom;

    // すでに2人いる場合
    if (room.players.p1 && room.players.p2) {
        return { success: false, error: "Room is full" };
    }

    const playerUuid = `player-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const newPlayer: OnlinePlayer = {
        uuid: playerUuid,
        name: playerName,
    };

    // p2として参加
    if (!room.players.p2) {
        await updateDoc(roomRef, {
            "players.p2": newPlayer,
            status: "playing",
            updatedAt: serverTimestamp(),
        });
        return { success: true, playerSlot: "p2" };
    }

    return { success: false, error: "Unknown error" };
}

/**
 * ルームの状態をリアルタイムで購読
 */
export function subscribeToRoom(
    roomId: string,
    callback: (room: FirestoreRoom | null) => void
): Unsubscribe {
    const roomRef = doc(firestore, ROOMS_COLLECTION, roomId);

    return onSnapshot(roomRef, (snapshot) => {
        if (snapshot.exists()) {
            callback(snapshot.data() as FirestoreRoom);
        } else {
            callback(null);
        }
    });
}

/**
 * ターン情報を更新
 */
export async function updateTurn(
    roomId: string,
    updates: Partial<FirestoreRoom>
): Promise<void> {
    const roomRef = doc(firestore, ROOMS_COLLECTION, roomId);
    await updateDoc(roomRef, {
        ...updates,
        updatedAt: serverTimestamp(),
    });
}

/**
 * スコアを更新
 */
export async function updateScore(
    roomId: string,
    player: "p1" | "p2",
    additionalScore: number
): Promise<void> {
    const roomRef = doc(firestore, ROOMS_COLLECTION, roomId);
    const roomSnap = await getDoc(roomRef);

    if (!roomSnap.exists()) {
        throw new Error("Room not found");
    }

    const room = roomSnap.data() as FirestoreRoom;
    const newScore = room.scores[player] + additionalScore;

    await updateDoc(roomRef, {
        [`scores.${player}`]: newScore,
        updatedAt: serverTimestamp(),
    });
}

/**
 * ルームから退出（クリーンアップ）
 */
export async function leaveRoom(
    roomId: string,
    playerSlot: "p1" | "p2"
): Promise<void> {
    const roomRef = doc(firestore, ROOMS_COLLECTION, roomId);
    await updateDoc(roomRef, {
        [`players.${playerSlot}`]: null,
        updatedAt: serverTimestamp(),
    });
}

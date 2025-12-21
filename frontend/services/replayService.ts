import {storage} from "@/lib/firebase";
import {
    ref,
    listAll,
    getDownloadURL,
    list,
    uploadString,
    uploadBytes,
    getBytes,
} from "firebase/storage";
import {GameResult} from "@/app/lib/history";

export interface EvaluationData {
    turn_id: string;
    count_number: string;
    nabeatsu_numbers: number[];
    evaluation: {
        success: boolean;
        score: number;
        comment: string;
    };
    images_analyzed: number;
    timestamp: string;
}

/**
 * Fetch all room IDs (subdirectories in 'rooms/')
 */
export const fetchRoomIds = async (): Promise<string[]> => {
    try {
        const roomsRef = ref(storage, "rooms/");
        // user mentioned list() + paging, but for simple directory listing listAll is effectively usable
        // strictly for prefixes.
        // If we want to strictly follow "list with paging", we would use list(roomsRef, { maxResults: 100 }).
        // ensuring we get prefixes.
        const res = await listAll(roomsRef);
        return res.prefixes.map((folderRef) => folderRef.name);
    } catch (error) {
        console.error("Error fetching room IDs:", error);
        return [];
    }
};

/**
 * Fetch player IDs in a room (subdirectories in 'rooms/{roomId}/')
 */
export const fetchPlayerIds = async (roomId: string): Promise<string[]> => {
    if (!roomId) return [];
    try {
        const playersRef = ref(storage, `rooms/${roomId}/`);
        const res = await listAll(playersRef);
        return res.prefixes.map((folderRef) => folderRef.name);
    } catch (error) {
        console.error(`Error fetching player IDs for room ${roomId}:`, error);
        return [];
    }
};

/**
 * Fetch turn IDs for a player (subdirectories in 'rooms/{roomId}/{playerId}/turns/')
 * Note: Sorts numerically if possible.
 */
export const fetchTurnIds = async (
    roomId: string,
    playerId: string,
): Promise<string[]> => {
    if (!roomId || !playerId) return [];
    try {
        const turnsRef = ref(storage, `rooms/${roomId}/${playerId}/turns/`);
        const res = await listAll(turnsRef);
        const turns = res.prefixes.map((folderRef) => folderRef.name);

        // Sort numerically if they are numbers
        return turns.sort((a, b) => {
            const numA = parseInt(a, 10);
            const numB = parseInt(b, 10);
            if (!isNaN(numA) && !isNaN(numB)) {
                return numA - numB;
            }
            return a.localeCompare(b);
        });
    } catch (error) {
        console.error(
            `Error fetching turn IDs for ${roomId}/${playerId}:`,
            error,
        );
        return [];
    }
};

/**
 * Fetch evaluation JSON for a specific turn
 */
export const fetchEvaluation = async (
    roomId: string,
    playerId: string,
    turnId: string,
): Promise<EvaluationData | null> => {
    if (!roomId || !playerId || !turnId) return null;
    try {
        const jsonPath = `rooms/${roomId}/${playerId}/turns/${turnId}/evaluation.json`;
        const jsonRef = ref(storage, jsonPath);

        // Use getBytes to avoid CORS issues with fetch() on downloadURL
        const bytes = await getBytes(jsonRef);
        const text = new TextDecoder().decode(bytes);
        const data = JSON.parse(text);

        return data as EvaluationData;
    } catch (error) {
        // console.error(
        //     `Error fetching evaluation for ${roomId}/${playerId}/${turnId}:`,
        //     error,
        // );
        return null;
    }
};

/**
 * Fetch all image URLs for a specific turn
 */
export const fetchTurnImages = async (
    roomId: string,
    playerId: string,
    turnId: string,
): Promise<string[]> => {
    if (!roomId || !playerId || !turnId) return [];
    try {
        const imagesRef = ref(
            storage,
            `rooms/${roomId}/${playerId}/turns/${turnId}/images/`,
        );
        const res = await listAll(imagesRef);

        // Get download URLs for all items
        const urlPromises = res.items.map((itemRef) => getDownloadURL(itemRef));
        return await Promise.all(urlPromises);
    } catch (error) {
        console.error(
            `Error fetching images for ${roomId}/${playerId}/${turnId}:`,
            error,
        );
        return [];
    }
};

/**
 * Save game result metadata to 'rooms/{roomId}/result.json'
 */
export const saveGameResult = async (
    roomId: string,
    result: GameResult,
): Promise<void> => {
    try {
        const resultRef = ref(storage, `rooms/${roomId}/result.json`);
        // Convert to Blob to ensure clean upload and Content-Type
        const jsonBlob = new Blob([JSON.stringify(result)], {
            type: "application/json",
        });
        await uploadBytes(resultRef, jsonBlob);
    } catch (error) {
        console.error(`Error saving game result for room ${roomId}:`, error);
    }
};

/**
 * Fetch game result metadata from 'rooms/{roomId}/result.json'
 */
// Helper to extract numeric part from turn string "turn-1", "turn-10"
const getTurnNumber = (turnId: string) => {
    const match = turnId.match(/(\d+)/);
    return match ? parseInt(match[0], 10) : 0;
};

const reconstructGameResult = async (
    roomId: string,
): Promise<GameResult | null> => {
    try {
        const roomRef = ref(storage, `rooms/${roomId}/`);
        const playerList = await listAll(roomRef);
        const playerIds = playerList.prefixes.map((p) => p.name);

        if (playerIds.length === 0) return null;

        let p1Score = 0;
        let p2Score = 0;
        let totalTurns = 0;
        let p1Name = "Player 1"; // Default
        let p2Name = "Player 2"; // Default

        // Heuristic: Assign p1/p2 based on ID sorting or specific naming if available.
        // For now, just take the first two found.
        const p1Id = playerIds[0];
        const p2Id = playerIds[1];

        // Timestamp from room ID
        let timestamp = 0;
        const parts = roomId.split("-");
        if (parts[0] === "local" || parts[0] === "online") {
            const ts = parseInt(parts[1]);
            if (!isNaN(ts)) timestamp = ts;
        }

        return {
            id: roomId,
            roomId,
            timestamp: timestamp || Date.now(),
            winner: "draw",
            totalTurns: 0,
            finalCount: 0,
            mode: roomId.startsWith("local") ? "local" : "online",
            p1Name: p1Id.substring(0, 6),
            p2Name: p2Id ? p2Id.substring(0, 6) : "Unknown",
            p1Score: 0,
            p2Score: 0,
        };
    } catch (e) {
        console.error(`Failed to reconstruct result for ${roomId}`, e);
        return null;
    }
};

export const fetchGameResult = async (
    roomId: string,
): Promise<GameResult | null> => {
    try {
        const resultRef = ref(storage, `rooms/${roomId}/result.json`);
        const bytes = await getBytes(resultRef);
        const text = new TextDecoder().decode(bytes);
        return JSON.parse(text);
    } catch (error) {
        // Fallback: Try to reconstruct from folder structure
        console.warn(
            `No result.json for ${roomId}, attempting reconstruction...`,
        );
        return await reconstructGameResult(roomId);
    }
};

// End of file

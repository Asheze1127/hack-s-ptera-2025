import { storage } from "@/lib/firebase";
import {
    ref,
    listAll,
    getDownloadURL,
    getBytes,
    uploadBytes,
} from "firebase/storage";
import { GameResult } from "@/app/lib/history";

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
 * Helper to identify all potential storage paths for a given room ID.
 * Handles:
 * 1. Standard/Local: rooms/{roomId}/
 * 2. Online Split: rooms/{roomId}-p1/ and rooms/{roomId}-p2/
 */
const getPotentialRoomPaths = (roomId: string): string[] => {
    // If the roomId already has -p1/-p2 suffix (though it shouldn't if we normalize), handle it?
    // We assume input roomId is the "base" ID (e.g. online-room-xxx).
    return [
        `rooms/${roomId}/`,
        `rooms/${roomId}-p1/`,
        `rooms/${roomId}-p2/`,
    ];
};

/**
 * Fetch all room IDs (subdirectories in 'rooms/')
 * Normalizes 'online-room-xxx-p1' and 'online-room-xxx-p2' into 'online-room-xxx'.
 */
export const fetchRoomIds = async (): Promise<string[]> => {
    try {
        const roomsRef = ref(storage, "rooms/");
        const res = await listAll(roomsRef);

        const roomIds = new Set<string>();

        res.prefixes.forEach((folderRef) => {
            let name = folderRef.name;
            // Normalize online room names
            if (name.endsWith("-p1")) {
                name = name.substring(0, name.length - 3);
            } else if (name.endsWith("-p2")) {
                name = name.substring(0, name.length - 3);
            }
            roomIds.add(name);
        });

        return Array.from(roomIds);
    } catch (error) {
        console.error("Error fetching room IDs:", error);
        return [];
    }
};

/**
 * Fetch player IDs in a room.
 * Aggregates players from all potential split folders.
 */
export const fetchPlayerIds = async (roomId: string): Promise<string[]> => {
    if (!roomId) return [];
    try {
        const potentialPaths = getPotentialRoomPaths(roomId);
        const playerIds = new Set<string>();

        await Promise.all(potentialPaths.map(async (path) => {
            try {
                const roomRef = ref(storage, path);
                const res = await listAll(roomRef);
                res.prefixes.forEach(p => playerIds.add(p.name));
            } catch (e) {
                // Ignore paths that don't exist
            }
        }));

        return Array.from(playerIds);
    } catch (error) {
        console.error(`Error fetching player IDs for room ${roomId}:`, error);
        return [];
    }
};

/**
 * Helper to find the actual storage path for a specific player.
 */
const getPlayerStoragePath = async (roomId: string, playerId: string): Promise<string | null> => {
    const potentialPaths = getPotentialRoomPaths(roomId);

    for (const path of potentialPaths) {
        try {
            const roomRef = ref(storage, path);
            const res = await listAll(roomRef);
            if (res.prefixes.some(p => p.name === playerId)) {
                return `${path}${playerId}/`;
            }
        } catch (e) {
            // continue
        }
    }
    return null;
};

/**
 * Fetch turn IDs for a player (subdirectories in 'rooms/{roomId}/.../{playerId}/turns/')
 */
export const fetchTurnIds = async (
    roomId: string,
    playerId: string,
): Promise<string[]> => {
    if (!roomId || !playerId) return [];
    try {
        const playerPath = await getPlayerStoragePath(roomId, playerId);
        if (!playerPath) return [];

        const turnsRef = ref(storage, `${playerPath}turns/`);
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
        const playerPath = await getPlayerStoragePath(roomId, playerId);
        if (!playerPath) return null;

        const jsonPath = `${playerPath}turns/${turnId}/evaluation.json`;
        const jsonRef = ref(storage, jsonPath);

        const bytes = await getBytes(jsonRef);
        const text = new TextDecoder().decode(bytes);
        const data = JSON.parse(text);

        return data as EvaluationData;
    } catch (error) {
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
        const playerPath = await getPlayerStoragePath(roomId, playerId);
        if (!playerPath) return [];

        const imagesRef = ref(storage, `${playerPath}turns/${turnId}/images/`);
        const res = await listAll(imagesRef);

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
        const jsonBlob = new Blob([JSON.stringify(result)], {
            type: "application/json",
        });
        await uploadBytes(resultRef, jsonBlob);
    } catch (error) {
        console.error(`Error saving game result for room ${roomId}:`, error);
    }
};

const reconstructGameResult = async (
    roomId: string,
): Promise<GameResult | null> => {
    try {
        // Find all players and their locations
        const potentialPaths = getPotentialRoomPaths(roomId);
        let p1Name = "Unknown";
        let p2Name = "Unknown";
        let playerIds: string[] = [];

        for (const path of potentialPaths) {
            try {
                const roomRef = ref(storage, path);
                const res = await listAll(roomRef);
                const playersInPath = res.prefixes.map(p => p.name);
                playerIds = [...playerIds, ...playersInPath];

                if (path.endsWith("-p1/")) {
                    if (playersInPath.length > 0) p1Name = playersInPath[0];
                } else if (path.endsWith("-p2/")) {
                    if (playersInPath.length > 0) p2Name = playersInPath[0];
                } else if (path.endsWith("/")) {
                    // Local / Standard: just assign in order
                    if (playersInPath.length > 0 && p1Name === "Unknown") p1Name = playersInPath[0];
                    if (playersInPath.length > 1 && p2Name === "Unknown") p2Name = playersInPath[1];
                }
            } catch (e) {
                // path doesn't exist
            }
        }

        // Fallback if specific p1/p2 folders weren't found but players exist
        if (p1Name === "Unknown" && playerIds.length > 0) p1Name = playerIds[0];
        if (p2Name === "Unknown" && playerIds.length > 1) p2Name = playerIds[1];

        if (playerIds.length === 0) return null;

        let timestamp = 0;
        const parts = roomId.split("-");
        // "local-TIMESTAMP-..." or "online-room-TIMESTAMP-..."
        // If "online-room-...", parts[0]=online, parts[1]=room, parts[2]=timestamp
        if (parts[0] === "local") {
            const ts = parseInt(parts[1]);
            if (!isNaN(ts)) timestamp = ts;
        } else if (parts[0] === "online" && parts[1] === "room") {
            const ts = parseInt(parts[2]);
            if (!isNaN(ts)) timestamp = ts;
        }

        return {
            id: roomId,
            roomId,
            timestamp: timestamp || Date.now(),
            winner: "draw", // Cannot determine winner easily without full eval
            totalTurns: 0,
            finalCount: 0,
            mode: roomId.startsWith("local") ? "local" : "online",
            p1Name,
            p2Name,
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
        // Try to fetch result.json from base room path
        // For online rooms, result.json might not exist at base "online-room-xxx/" if it doesn't exist.
        // It might be in "-p1" or "-p2"? Or nowhere?
        // Let's assume re-construction is safer for this hackathon context if missing.
        const resultRef = ref(storage, `rooms/${roomId}/result.json`);
        const bytes = await getBytes(resultRef);
        const text = new TextDecoder().decode(bytes);
        return JSON.parse(text);
    } catch (error) {
        console.warn(
            `No result.json for ${roomId}, attempting reconstruction...`,
        );
        return await reconstructGameResult(roomId);
    }
};

// End of file

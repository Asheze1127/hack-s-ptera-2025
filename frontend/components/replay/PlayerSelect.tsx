import React, {useEffect, useState} from "react";
import {fetchPlayerIds} from "@/services/replayService";
import {Loader2, ArrowLeft} from "lucide-react";

interface PlayerSelectProps {
    roomId: string;
    onSelect: (playerId: string) => void;
    onBack: () => void;
}

export function PlayerSelect({roomId, onSelect, onBack}: PlayerSelectProps) {
    const [players, setPlayers] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchPlayerIds(roomId).then((ids) => {
            setPlayers(ids);
            setLoading(false);
        });
    }, [roomId]);

    if (loading) {
        return (
            <div className="flex justify-center p-8">
                <Loader2 className="animate-spin h-8 w-8 text-white" />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-4 mb-6">
                <button
                    onClick={onBack}
                    className="p-2 hover:bg-white/10 rounded-full transition-colors text-white"
                >
                    <ArrowLeft size={24} />
                </button>
                <h2 className="text-xl font-bold text-white">
                    Players in{" "}
                    <span className="font-mono text-cyan-300">{roomId}</span>
                </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {players.length === 0 ? (
                    <div className="col-span-full text-center text-gray-400">
                        No players found
                    </div>
                ) : (
                    players.map((playerId) => (
                        <button
                            key={playerId}
                            onClick={() => onSelect(playerId)}
                            className="p-6 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl transition-all text-left group"
                        >
                            <div className="text-sm text-gray-400 mb-1">
                                Player ID
                            </div>
                            <span className="text-lg font-mono font-medium text-white group-hover:text-cyan-300 truncate block">
                                {playerId}
                            </span>
                        </button>
                    ))
                )}
            </div>
        </div>
    );
}

import React, {useEffect, useState} from "react";
import {fetchRoomIds} from "@/services/replayService";
import {Loader2} from "lucide-react";

interface RoomSelectProps {
    onSelect: (roomId: string) => void;
}

export function RoomSelect({onSelect}: RoomSelectProps) {
    const [rooms, setRooms] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchRoomIds().then((ids) => {
            setRooms(ids);
            setLoading(false);
        });
    }, []);

    if (loading) {
        return (
            <div className="flex justify-center p-8">
                <Loader2 className="animate-spin h-8 w-8 text-white" />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <h2 className="text-xl font-bold text-white text-center">
                Select Room
            </h2>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {rooms.length === 0 ? (
                    <div className="col-span-full text-center text-gray-400">
                        No rooms found
                    </div>
                ) : (
                    rooms.map((roomId) => (
                        <button
                            key={roomId}
                            onClick={() => onSelect(roomId)}
                            className="p-6 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl transition-all text-left group"
                        >
                            <span className="text-lg font-mono font-medium text-white group-hover:text-cyan-300">
                                {roomId}
                            </span>
                        </button>
                    ))
                )}
            </div>
        </div>
    );
}

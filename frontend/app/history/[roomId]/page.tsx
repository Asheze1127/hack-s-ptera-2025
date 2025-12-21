"use client";

import { use, useEffect, useState } from "react";
import { ReplayViewer } from "@/components/replay/ReplayViewer";
import { fetchGameResult } from "@/services/replayService";
import { GameResult } from "@/app/lib/history";
import { Loader2 } from "lucide-react";
import { useSearchParams, useRouter } from "next/navigation";

export default function HistoryDetailPage({
    params,
}: {
    params: Promise<{ roomId: string }>;
}) {
    const { roomId } = use(params);
    const [result, setResult] = useState<GameResult | null>(null);
    const [gameLoading, setGameLoading] = useState(true);
    const router = useRouter();

    useEffect(() => {
        const loadResult = async () => {
            if (!roomId) return;
            const res = await fetchGameResult(roomId);
            setResult(res);
            setGameLoading(false);
        };
        loadResult();
    }, [roomId]);

    // Handle Back Navigation - Go back to History list
    const handleBack = () => {
        router.push("/history");
    };

    if (gameLoading) {
        return (
            <div className="min-h-screen bg-[radial-gradient(circle_at_center,var(--tw-gradient-stops))] from-white to-gray-200 flex flex-col items-center justify-center gap-4">
                <Loader2 className="w-12 h-12 text-black animate-spin" />
                <div className="text-xl font-black italic uppercase tracking-tighter animate-pulse">
                    Loading Battle...
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[radial-gradient(circle_at_center,var(--tw-gradient-stops))] from-white to-gray-200">
            <ReplayViewer
                roomId={roomId}
                // We pass generic player ID or ignore it in the viewer now that we fetch all turns
                playerId=""
                onBack={handleBack}
                gameResult={result}
            />
        </div>
    );
}

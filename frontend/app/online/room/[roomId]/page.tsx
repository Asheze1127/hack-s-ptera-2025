"use client";

import Link from "next/link";
import {Copy, Play, ArrowLeft} from "lucide-react";
import {useState, useEffect, use} from "react";

export default function OnlineRoomPage({
    params,
    searchParams,
}: {
    params: Promise<{roomId: string}>;
    searchParams: Promise<{name?: string}>;
}) {
    const {roomId} = use(params);
    const {name: myNameQuery} = use(searchParams);
    const myName = myNameQuery || "";

    const [copied, setCopied] = useState(false);
    const [opponentFound, setOpponentFound] = useState(false);
    const [opponentName, setOpponentName] = useState<string | null>(null);
    const [isHost, setIsHost] = useState(false);
    const [shareUrl, setShareUrl] = useState("");

    useEffect(() => {
        setShareUrl(window.location.href);
    }, []);

    useEffect(() => {
        const EVENT_KEY = "nabeatsu_online_event";

        const broadcast = (type: "JOIN" | "HERE", payload: {name: string}) => {
            localStorage.setItem(
                EVENT_KEY,
                JSON.stringify({
                    roomId,
                    type,
                    timestamp: Date.now(),
                    payload,
                }),
            );
        };

        const handleStorage = (e: StorageEvent) => {
            if (e.key === EVENT_KEY && e.newValue) {
                const event = JSON.parse(e.newValue);
                if (event.roomId !== roomId) return;

                if (event.type === "JOIN") {
                    setOpponentFound(true);
                    setOpponentName(event.payload.name);
                    setIsHost(true); // I was here first
                    broadcast("HERE", {name: myName});
                } else if (event.type === "HERE") {
                    setOpponentFound(true);
                    setOpponentName(event.payload.name);
                    setIsHost(false); // I am the joiner
                }
            }
        };

        window.addEventListener("storage", handleStorage);
        // Announce presence
        broadcast("JOIN", {name: myName});

        return () => window.removeEventListener("storage", handleStorage);
    }, [roomId, myName]);

    const handleCopy = () => {
        navigator.clipboard
            .writeText(shareUrl)
            .then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            })
            .catch((err) => {
                console.error("Clipboard permission failed:", err);
                // Optionally show error state, but for now just logging to avoid crash
            });
    };

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-lg pt-20">
            <div className="text-center space-y-2">
                <h2 className="text-4xl font-black italic uppercase tracking-tighter transform -rotate-1 text-secondary drop-shadow-[4px_4px_0_black]">
                    WAITING ROOM
                </h2>
                <span className="bg-black text-white px-4 py-1 font-bold text-xl inline-block -rotate-2">
                    Room: {roomId}
                </span>
            </div>

            <div className="cartoon-card p-8 w-full flex flex-col gap-6 bg-white">
                <div className="space-y-4">
                    <div className="flex items-center justify-between border-b-2 border-black pb-2">
                        <h3 className="font-black text-xl">SHARE LINK</h3>
                        <button
                            onClick={handleCopy}
                            className="cartoon-btn px-3 py-1 bg-accent text-xs flex items-center gap-1"
                        >
                            <Copy className="w-4 h-4" />
                            {copied ? "COPIED!" : "COPY"}
                        </button>
                    </div>

                    <div className="bg-gray-100 p-4 border-4 border-black font-mono text-sm break-all">
                        {/* Show placeholder if server-side, exact URL on client */}
                        {shareUrl || "Loading..."}
                    </div>

                    <p className="text-sm font-bold text-gray-500">
                        {opponentFound
                            ? `Opponent Found: ${opponentName}`
                            : "Waiting for opponent..."}
                    </p>
                </div>

                <Link
                    href={
                        opponentFound
                            ? `/online/room/${roomId}/game?p1=${encodeURIComponent(isHost ? myName : opponentName || "")}&p2=${encodeURIComponent(isHost ? opponentName || "" : myName)}&role=${isHost ? "p1" : "p2"}`
                            : "#"
                    }
                    className={`w-full block ${!opponentFound ? "pointer-events-none opacity-50" : ""}`}
                    aria-disabled={!opponentFound}
                >
                    <button
                        disabled={!opponentFound}
                        className="cartoon-btn w-full p-4 bg-primary text-black flex items-center justify-center gap-2 text-xl hover:bg-pink-400 disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                        <Play className="w-6 h-6 stroke-3 fill-black" />
                        <span className="font-black uppercase">
                            {opponentFound ? "Start Game" : "Waiting..."}
                        </span>
                    </button>
                </Link>
            </div>

            <Link
                href="/online/lobby"
                className="font-bold text-gray-500 hover:text-black underline decoration-2 flex items-center gap-2"
            >
                <ArrowLeft className="w-4 h-4" />
                BACK TO LOBBY
            </Link>
        </div>
    );
}

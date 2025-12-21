"use client";

import { useRouter } from "next/navigation";
import { Copy, Play, ArrowLeft } from "lucide-react";
import { useState, useEffect, use } from "react";
import { subscribeToRoom, joinRoom } from "@/services/firestore";
import { FirestoreRoom } from "@/app/lib/types";

export default function OnlineRoomPage({
    params,
    searchParams,
}: {
    params: Promise<{ roomId: string }>;
    searchParams: Promise<{ name?: string; slot?: "p1" | "p2" }>;
}) {
    const router = useRouter();
    const { roomId } = use(params);
    const { name: myNameQuery, slot: mySlotQuery } = use(searchParams);
    const myName = myNameQuery || "";
    const mySlot = mySlotQuery || null;

    const [copied, setCopied] = useState(false);
    const [room, setRoom] = useState<FirestoreRoom | null>(null);
    const [shareUrl, setShareUrl] = useState("");
    const [isJoining, setIsJoining] = useState(false);
    const [joinName, setJoinName] = useState(""); // p2用の名前入力

    useEffect(() => {
        setShareUrl(window.location.href.replace(/&slot=p[12]/, "").replace(/&name=[^&]*/, ""));
    }, []);

    // Firestore購読
    useEffect(() => {
        const unsubscribe = subscribeToRoom(roomId, (roomData) => {
            setRoom(roomData);
        });

        return unsubscribe;
    }, [roomId]);

    // p2として参加（手動ボタン押下時）
    const handleJoinAsP2 = async () => {
        if (!joinName || !room) return;

        setIsJoining(true);
        try {
            const result = await joinRoom(roomId, joinName);
            if (result.success) {
                // URLにslotを追加
                const newUrl = `${window.location.pathname}?name=${encodeURIComponent(joinName)}&slot=p2`;
                window.history.replaceState({}, "", newUrl);
                window.location.reload(); // ページをリロードして状態を更新
            } else {
                alert(result.error || "参加に失敗しました");
            }
        } catch (error) {
            console.error("Failed to join room:", error);
            alert("参加に失敗しました");
        } finally {
            setIsJoining(false);
        }
    };

    const handleCopy = () => {
        navigator.clipboard
            .writeText(shareUrl)
            .then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            })
            .catch((err) => {
                console.error("Clipboard permission failed:", err);
            });
    };

    const handleStartGame = () => {
        if (!room || !room.players.p1 || !room.players.p2) return;

        const p1Name = room.players.p1.name;
        const p2Name = room.players.p2.name;
        const targetCount = room.targetCount;

        router.push(
            `/online/room/${roomId}/game?p1=${encodeURIComponent(p1Name)}&p2=${encodeURIComponent(p2Name)}&target=${targetCount}&slot=${mySlot}`
        );
    };

    const isReady = room && room.players.p1 && room.players.p2;
    const opponentName = mySlot === "p1" ? room?.players.p2?.name : room?.players.p1?.name;

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-lg pt-20">
            <div className="text-center space-y-2">
                <h2 className="text-4xl font-black italic uppercase tracking-tighter transform -rotate-1 text-secondary drop-shadow-[4px_4px_0_black]">
                    WAITING ROOM
                </h2>
                <span className="bg-black text-white px-4 py-1 font-bold text-xl inline-block -rotate-2">
                    Room: {roomId.slice(-8)}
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
                        {shareUrl || "Loading..."}
                    </div>

                    <div className="space-y-2">
                        <p className="text-sm font-bold text-gray-700">
                            プレイヤー1: {room?.players.p1?.name || "待機中..."}
                        </p>
                        <p className="text-sm font-bold text-gray-700">
                            プレイヤー2: {room?.players.p2?.name || "待機中..."}
                        </p>
                    </div>

                    {/* p2参加フォーム（p2がいない & 自分がp1でない場合） */}
                    {room && !room.players.p2 && mySlot !== "p1" && (
                        <div className="space-y-3 p-4 bg-yellow-50 border-2 border-yellow-400 rounded">
                            <p className="font-bold text-sm">このルームに参加しますか？</p>
                            <input
                                type="text"
                                value={joinName}
                                onChange={(e) => setJoinName(e.target.value)}
                                placeholder="あなたの名前を入力"
                                className="w-full border-4 border-black p-3 font-bold text-lg bg-white focus:outline-none focus:shadow-[4px_4px_0_0_black] transition-all"
                            />
                            <button
                                onClick={handleJoinAsP2}
                                disabled={!joinName || isJoining}
                                className="cartoon-btn w-full p-3 bg-secondary text-black font-bold hover:bg-pink-300 disabled:bg-gray-300 disabled:cursor-not-allowed"
                            >
                                {isJoining ? "参加中..." : "参加する"}
                            </button>
                        </div>
                    )}

                    <p className="text-sm font-bold text-center py-2 bg-accent/20 border-2 border-black">
                        {isReady
                            ? `✅ 準備完了！ 目標: ${room.targetCount}`
                            : "⏳ 相手を待っています..."}
                    </p>
                </div>

                <button
                    onClick={handleStartGame}
                    disabled={!isReady}
                    className="cartoon-btn w-full p-4 bg-primary text-black flex items-center justify-center gap-2 text-xl hover:bg-pink-400 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                    <Play className="w-6 h-6 stroke-3 fill-black" />
                    <span className="font-black uppercase">
                        {isReady ? "Start Game" : "Waiting..."}
                    </span>
                </button>
            </div>

            <div
                onClick={() => router.push("/online/lobby")}
                className="font-bold text-gray-500 hover:text-black underline decoration-2 flex items-center gap-2 cursor-pointer"
            >
                <ArrowLeft className="w-4 h-4" />
                BACK TO LOBBY
            </div>
        </div>
    );
}

"use client";

import { useRouter } from "next/navigation";
import { Rocket, ArrowLeft } from "lucide-react";
import { useState } from "react";
import { createRoom } from "@/services/firestore";

export default function OnlineLobbyPage() {
    const router = useRouter();
    const [name, setName] = useState("");
    const [targetCount, setTargetCount] = useState(20);
    const [isCreating, setIsCreating] = useState(false);

    const handleCreateRoom = async () => {
        if (!name) return;

        console.log("🚀 Creating room with:", { name, targetCount });
        setIsCreating(true);
        try {
            const roomId = await createRoom(name, targetCount);
            console.log("✅ Room created:", roomId);
            const url = `/online/room/${roomId}?name=${encodeURIComponent(name)}&slot=p1`;
            console.log("🔗 Navigating to:", url);
            router.push(url);
        } catch (error) {
            console.error("❌ Failed to create room:", error);
            alert(`ルーム作成に失敗しました: ${error}`);
            setIsCreating(false);
        }
    };

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-lg pt-20">
            <div className="text-center space-y-2">
                <h2 className="text-4xl font-black italic uppercase tracking-tighter transform -rotate-1 text-secondary drop-shadow-[4px_4px_0_black]">
                    ONLINE LOBBY
                </h2>
                <p className="font-bold text-gray-500 bg-white px-2 inline-block border-2 border-black rotate-1">
                    全宇宙と戦え！
                </p>
            </div>

            <div className="cartoon-card p-8 w-full flex flex-col gap-6 bg-white">
                <div className="space-y-4">
                    <h3 className="font-black text-xl border-b-2 border-black pb-2">
                        ROOM SETUP
                    </h3>

                    <div className="space-y-2">
                        <label className="font-bold text-sm uppercase">
                            Your Name
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="名前を入力"
                            className="w-full border-4 border-black p-3 font-bold text-lg bg-gray-100 focus:bg-white focus:outline-none focus:shadow-[4px_4px_0_0_rgba(0,0,0,0.2)] transition-all"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="font-bold text-sm uppercase">
                            目標カウント
                        </label>
                        <div className="grid grid-cols-3 gap-3">
                            {[20, 30, 50].map((target) => (
                                <button
                                    key={target}
                                    onClick={() => setTargetCount(target)}
                                    className={`cartoon-btn p-3 text-lg font-black transition-all ${targetCount === target
                                        ? "bg-accent text-black scale-105"
                                        : "bg-white text-gray-600 hover:bg-gray-100"
                                        }`}
                                >
                                    {target}
                                </button>
                            ))}
                        </div>
                    </div>

                    <button
                        onClick={handleCreateRoom}
                        disabled={!name || isCreating}
                        className="cartoon-btn w-full p-4 bg-primary text-black flex items-center justify-center gap-2 text-xl hover:bg-pink-400 disabled:bg-gray-300 disabled:cursor-not-allowed mt-4"
                    >
                        <Rocket className="w-6 h-6 stroke-3" />
                        <span className="font-black uppercase">
                            {isCreating ? "Creating..." : "CREATE ROOM"}
                        </span>
                    </button>
                </div>
            </div>

            <div className="cartoon-card p-6 w-full bg-white">
                <h3 className="font-black text-lg border-b-2 border-black pb-2 mb-3">
                    OR JOIN EXISTING ROOM
                </h3>
                <p className="text-sm text-gray-500 font-bold mb-2">
                    友達からルームIDを受け取ったら、待機画面から参加できます
                </p>
            </div>

            <div
                onClick={() => router.push("/")}
                className="font-bold text-gray-500 hover:text-black underline decoration-2 flex items-center gap-2 cursor-pointer"
            >
                <ArrowLeft className="w-4 h-4" />
                BACK TO MENU
            </div>
        </div>
    );
}

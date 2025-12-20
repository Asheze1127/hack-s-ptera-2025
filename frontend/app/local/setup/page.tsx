// app/local/setup/page.tsx
"use client";

import Link from "next/link";
import { Play, User } from "lucide-react";
import { useState } from "react";

export default function LocalSetupPage() {
    const [p1Name, setP1Name] = useState("");
    const [p2Name, setP2Name] = useState("");
    const [targetCount, setTargetCount] = useState(20); // デフォルトは20

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-lg">
            <div className="text-center space-y-2">
                <h2 className="text-4xl font-black italic uppercase tracking-tighter transform -rotate-2 text-primary drop-shadow-[4px_4px_0_black]">
                    BATTLE SETUP
                </h2>
                <p className="font-bold text-gray-500 bg-white px-2 inline-block border-2 border-black -rotate-1">
                    準備はいいか！？
                </p>
            </div>

            <div className="cartoon-card p-8 w-full flex flex-col gap-6 bg-white relative overflow-hidden">
                <div className="absolute top-0 right-0 w-16 h-16 bg-secondary/20 rounded-bl-full -mr-8 -mt-8" />

                <div className="space-y-4">
                    <h3 className="font-black text-xl border-b-2 border-black pb-2 flex items-center gap-2">
                        <User className="w-6 h-6" />
                        PLAYER NAMES
                    </h3>

                    <div className="space-y-2">
                        <label className="font-bold text-sm block">1P</label>
                        <input
                            type="text"
                            value={p1Name}
                            onChange={(e) => setP1Name(e.target.value)}
                            className="w-full border-4 border-black p-3 font-bold text-lg bg-primary/10 focus:bg-white focus:outline-none focus:shadow-[4px_4px_0_0_black] transition-all"
                            placeholder="プレイヤー 1"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="font-bold text-sm block">2P</label>
                        <input
                            type="text"
                            value={p2Name}
                            onChange={(e) => setP2Name(e.target.value)}
                            className="w-full border-4 border-black p-3 font-bold text-lg bg-secondary/10 focus:bg-white focus:outline-none focus:shadow-[4px_4px_0_0_black] transition-all"
                            placeholder="プレイヤー 2"
                        />
                    </div>
                </div>

                <div className="h-px bg-black/10 border-t-2 border-dashed border-gray-300 my-2" />

                <div className="space-y-4">
                    <h3 className="font-black text-xl border-b-2 border-black pb-2">
                        目標カウント
                    </h3>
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

                <div className="h-px bg-black/10 border-t-2 border-dashed border-gray-300 my-2" />

                <div className="space-y-4">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center font-black">
                            1
                        </div>
                        <p className="font-bold text-lg">
                            マイク・カメラの許可を確認してね
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center font-black">
                            2
                        </div>
                        <p className="font-bold text-lg">
                            4の倍数と4が付く数のときは全力でバカになれ！
                        </p>
                    </div>
                </div>

                <div className="h-px bg-black/10 border-t-2 border-dashed border-gray-300 my-2" />

                <Link
                    href={`/local/game?p1=${encodeURIComponent(p1Name || "プレイヤー 1")}&p2=${encodeURIComponent(p2Name || "プレイヤー 2")}&target=${targetCount}`}
                    className="w-full"
                >
                    <button className="cartoon-btn w-full p-4 bg-accent text-black flex items-center justify-center gap-2 text-xl hover:bg-cyan-300">
                        <Play className="w-6 h-6 stroke-3 fill-black" />
                        <span className="font-black uppercase">スタート!</span>
                    </button>
                </Link>
            </div>

            <Link
                href="/"
                className="font-bold text-gray-500 hover:text-black underline decoration-2"
            >
                ← BACK TO MENU
            </Link>
        </div>
    );
}

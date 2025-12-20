"use client";

import Link from "next/link";
import {Rocket, ArrowLeft} from "lucide-react";
import {useState} from "react";

export default function OnlineLobbyPage() {
    const [name, setName] = useState("");
    const roomId = "test-room"; // Fixed for MVP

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
                            Room ID
                        </label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                defaultValue={roomId}
                                readOnly
                                className="w-full border-4 border-black p-3 font-bold text-lg bg-gray-100 opacity-60 cursor-not-allowed"
                            />
                        </div>
                        <p className="text-xs font-bold text-gray-400">
                            ※ MVPではIDは "{roomId}" 固定だ！
                        </p>
                    </div>

                    <Link
                        href={
                            name
                                ? `/online/room/${roomId}?name=${encodeURIComponent(name)}`
                                : "#"
                        }
                        className={`w-full block ${!name ? "pointer-events-none opacity-50" : ""}`}
                        aria-disabled={!name}
                    >
                        <button
                            disabled={!name}
                            className="cartoon-btn w-full p-4 bg-primary text-black flex items-center justify-center gap-2 text-xl hover:bg-pink-400 disabled:bg-gray-300 disabled:cursor-not-allowed mt-4"
                        >
                            <Rocket className="w-6 h-6 stroke-3" />
                            <span className="font-black uppercase">
                                JOIN ROOM
                            </span>
                        </button>
                    </Link>
                </div>
            </div>

            <Link
                href="/"
                className="font-bold text-gray-500 hover:text-black underline decoration-2 flex items-center gap-2"
            >
                <ArrowLeft className="w-4 h-4" />
                BACK TO MENU
            </Link>
        </div>
    );
}

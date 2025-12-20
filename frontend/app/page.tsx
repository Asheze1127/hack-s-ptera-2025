// app/page.tsx
import Link from "next/link";
import {Gamepad2, Globe, Video} from "lucide-react";

export default function HomePage() {
    return (
        <div className="flex flex-col items-center gap-10 w-full max-w-md">
            <div className="text-center space-y-2">
                <h1 className="text-6xl font-black italic uppercase tracking-tighter transform -rotate-3 text-primary drop-shadow-[5px_5px_0_black] stroke-2">
                    宇宙の
                    <br />
                    <span className="text-secondary ml-8">ナベアツ</span>
                    <br />
                    <span className="text-secondary ml-8">バトル</span>
                </h1>
            </div>

            <nav className="flex flex-col gap-4 w-full">
                <Link
                    href="/local/setup"
                    className="w-full group"
                >
                    <button className="cartoon-btn w-full p-6 bg-primary text-black flex items-center gap-4 text-xl group-hover:bg-pink-400">
                        <div className="bg-white border-2 border-black p-2 rounded-lg">
                            <Gamepad2 className="w-8 h-8 stroke-3" />
                        </div>
                        <div className="flex flex-col items-start">
                            <span className="font-black uppercase">
                                Start Game
                            </span>
                            <span className="text-xs font-bold opacity-80">
                                PC一台で遊ぶ
                            </span>
                        </div>
                    </button>
                </Link>

                <Link
                    href="/online/lobby"
                    className="w-full group"
                >
                    <button className="cartoon-btn w-full p-6 bg-secondary text-black flex items-center gap-4 text-xl group-hover:bg-yellow-300">
                        <div className="bg-white border-2 border-black p-2 rounded-lg">
                            <Globe className="w-8 h-8 stroke-3" />
                        </div>
                        <div className="flex flex-col items-start">
                            <span className="font-black uppercase">Online</span>
                            <span className="text-xs font-bold opacity-80">
                                オンライン対戦
                            </span>
                        </div>
                    </button>
                </Link>

                <Link
                    href="/history"
                    className="w-full group"
                >
                    <button className="cartoon-btn w-full p-6 bg-accent text-black flex items-center gap-4 text-xl group-hover:bg-cyan-300">
                        <div className="bg-white border-2 border-black p-2 rounded-lg">
                            <Video className="w-8 h-8 stroke-3" />
                        </div>
                        <div className="flex flex-col items-start">
                            <span className="font-black uppercase">
                                History
                            </span>
                            <span className="text-xs font-bold opacity-80">
                                対戦履歴
                            </span>
                        </div>
                    </button>
                </Link>
            </nav>
        </div>
    );
}

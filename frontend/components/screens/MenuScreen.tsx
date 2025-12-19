import React from "react";
import {Monitor, Globe} from "lucide-react";

interface MenuScreenProps {
    onStartLocal: () => void;
    onGoToLobby: () => void;
}

const MenuScreen: React.FC<MenuScreenProps> = ({onStartLocal, onGoToLobby}) => {
    return (
        <div className="min-h-screen bg-yellow-50 font-sans flex flex-col items-center justify-center p-4 relative overflow-hidden text-gray-800">
            {/* 背景パターン */}
            <div
                className="absolute inset-0 opacity-10"
                style={{
                    backgroundImage:
                        "radial-gradient(#000 1px, transparent 1px)",
                    backgroundSize: "20px 20px",
                }}
            ></div>

            {/* 集中線 */}
            <div className="absolute inset-0 bg-[conic-gradient(from_0deg_at_50%_50%,rgba(255,255,255,0)_0deg,rgba(255,200,0,0.2)_20deg,rgba(255,255,255,0)_40deg)] animate-spin-slow pointer-events-none"></div>

            <div className="z-10 text-center max-w-4xl w-full">
                <div className="mb-4 inline-block bg-black text-white px-4 py-1 font-bold transform -rotate-2">
                    正解のないバカを競え
                </div>
                <h1 className="text-7xl md:text-9xl font-black mb-2 tracking-tighter text-red-600 drop-shadow-[5px_5px_0px_rgba(0,0,0,1)] transform -rotate-3 leading-tight">
                    4の支配
                </h1>
                <p className="text-2xl font-bold mb-12 text-gray-900 bg-white inline-block px-4 py-2 border-4 border-black transform rotate-1 shadow-[4px_4px_0_0_rgba(0,0,0,1)]">
                    THE UNIVERSE OF FOUR
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 px-4">
                    <div
                        onClick={onGoToLobby}
                        className="bg-white border-4 border-black p-8 rounded-xl shadow-[8px_8px_0_0_rgba(0,0,0,1)] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all cursor-pointer flex flex-col items-center group"
                    >
                        <Globe className="w-20 h-20 text-blue-600 mb-4 group-hover:scale-110 transition-transform" />
                        <h2 className="text-3xl font-black mb-2">
                            オンライン対戦
                        </h2>
                        <p className="font-bold text-gray-500">
                            見知らぬアホと戦う
                        </p>
                    </div>

                    <div
                        onClick={onStartLocal}
                        className="bg-white border-4 border-black p-8 rounded-xl shadow-[8px_8px_0_0_rgba(0,0,0,1)] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all cursor-pointer flex flex-col items-center group"
                    >
                        <Monitor className="w-20 h-20 text-red-600 mb-4 group-hover:scale-110 transition-transform" />
                        <h2 className="text-3xl font-black mb-2">
                            ローカル対戦
                        </h2>
                        <p className="font-bold text-gray-500">
                            この場の全員でアホになる
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MenuScreen;

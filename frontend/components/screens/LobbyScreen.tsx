import React from "react";
import {Users, Globe, Sparkles} from "lucide-react";
import Button from "../ui/Button";
import Panel from "../ui/Panel";
import {Room} from "../../utils/types";

interface LobbyScreenProps {
    roomList: Room[];
    onBack: () => void;
    onEnterRoom: () => void;
}

const LobbyScreen: React.FC<LobbyScreenProps> = ({
    roomList,
    onBack,
    onEnterRoom,
}) => {
    return (
        <div className="min-h-screen bg-blue-50 text-gray-800 p-8">
            <Button
                onClick={onBack}
                variant="secondary"
                className="mb-8"
            >
                ← もどる
            </Button>
            <h2 className="text-4xl font-black mb-8 flex items-center gap-3 text-blue-900 border-b-4 border-blue-200 pb-4">
                <Globe className="text-blue-600 w-10 h-10" /> オンラインロビー
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-4">
                    {roomList.map((room) => (
                        <div
                            key={room.id}
                            className="bg-white border-2 border-gray-200 p-6 rounded-2xl flex justify-between items-center shadow-lg hover:border-blue-400 transition-colors"
                        >
                            <div>
                                <div className="font-bold text-2xl mb-1">
                                    {room.name}
                                </div>
                                <div className="flex items-center gap-4 text-sm text-gray-500 font-bold">
                                    <span className="bg-gray-100 px-2 py-1 rounded">
                                        ID: {room.id}
                                    </span>
                                    <span
                                        className={
                                            room.status === "playing"
                                                ? "text-red-500"
                                                : "text-green-500"
                                        }
                                    >
                                        ●{" "}
                                        {room.status === "playing"
                                            ? "対戦中"
                                            : "対戦待ち"}
                                    </span>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <div className="flex items-center gap-1 font-bold text-gray-600">
                                    <Users size={20} /> {room.players}/2
                                </div>
                                <Button
                                    variant={
                                        room.status === "playing"
                                            ? "secondary"
                                            : "blue"
                                    }
                                    disabled={room.status === "playing"}
                                    onClick={onEnterRoom}
                                >
                                    {room.status === "playing"
                                        ? "観戦"
                                        : "入室する"}
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>

                <Panel className="h-fit">
                    <h3 className="font-black text-xl mb-4 flex items-center gap-2">
                        <Sparkles className="text-yellow-500" /> 部屋を作成
                    </h3>
                    <div className="space-y-4">
                        <input
                            type="text"
                            placeholder="部屋名（例：アホの集い）"
                            className="w-full bg-gray-50 border-2 border-gray-300 rounded-lg p-3 font-bold focus:outline-none focus:border-blue-500"
                        />
                        <Button
                            onClick={onEnterRoom}
                            variant="action"
                            className="w-full"
                        >
                            部屋を作って待つ
                        </Button>
                    </div>
                </Panel>
            </div>
        </div>
    );
};

export default LobbyScreen;

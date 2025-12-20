"use client";

import React, { useState } from "react";
import { FaceCapture } from "../../components/FaceCapture";

export default function FaceDemoPage() {
    const [lastResult, setLastResult] = useState<any>(null);

    return (
        <div className="min-h-screen bg-gray-900 text-white p-8 flex flex-col items-center">
            <h1 className="text-3xl font-bold mb-8">Client-side Face Detection Demo</h1>

            <div className="bg-gray-800 p-8 rounded-xl shadow-2xl">
                <FaceCapture
                    roomId="demo-room"
                    playerUuid="demo-player"
                    turnId={`turn-${Date.now()}`}
                    countNumber="1-5"
                    onAnalysisResult={(res) => setLastResult(res)}
                />
            </div>

            {lastResult && (
                <div className="mt-8 p-4 bg-gray-800 rounded w-full max-w-2xl">
                    <h2 className="text-xl font-bold mb-2">Last Analysis Result</h2>
                    <pre className="overflow-auto max-h-60 text-xs">
                        {JSON.stringify(lastResult, null, 2)}
                    </pre>
                </div>
            )}

            <div className="mt-8 text-gray-400 text-sm max-w-lg text-center">
                <p>Make sure you have configured .env.local with Firebase and API Gateway credentials.</p>
            </div>
        </div>
    );
}

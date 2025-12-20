"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { faceDetectorService } from "../services/faceDetection";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../lib/firebase";
import { v4 as uuidv4 } from "uuid";
import Script from "next/script";

interface FaceCaptureProps {
    roomId: string;
    playerUuid: string;
    turnId: string;
    countNumber: string;
    onAnalysisResult?: (result: any) => void;
}

export const FaceCapture: React.FC<FaceCaptureProps> = ({
    roomId,
    playerUuid,
    turnId,
    countNumber,
    onAnalysisResult,
}) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [status, setStatus] = useState("Checking permissions...");
    const [debugInfo, setDebugInfo] = useState("");
    const [debugImage, setDebugImage] = useState<string | null>(null);

    const lastProcessTime = useRef<number>(0);
    const isProcessing = useRef<boolean>(false);
    const requestRef = useRef<number | null>(null);

    const startCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: { ideal: 640 },
                    height: { ideal: 480 },
                    facingMode: "user",
                },
            });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.onloadedmetadata = () => {
                    videoRef.current?.play();
                    setIsRecording(true);
                    setStatus("Running");
                };
            }
        } catch (err) {
            console.error("Camera error:", err);
            setStatus("Camera access denied");
        }
    };

    const stopCamera = () => {
        setIsRecording(false);
        if (videoRef.current && videoRef.current.srcObject) {
            const stream = videoRef.current.srcObject as MediaStream;
            stream.getTracks().forEach((track) => track.stop());
            videoRef.current.srcObject = null;
        }
        if (requestRef.current) {
            cancelAnimationFrame(requestRef.current);
        }
        setStatus("Stopped");
    };

    const processFrame = useCallback(async () => {
        if (!isRecording || !videoRef.current) return;

        const now = Date.now();
        // 0.5秒間隔 (500ms)
        if (now - lastProcessTime.current >= 500 && !isProcessing.current) {
            isProcessing.current = true;
            lastProcessTime.current = now;

            try {
                const video = videoRef.current;
                if (video.readyState === video.HAVE_ENOUGH_DATA) {
                    // 1. Detect
                    const faces = await faceDetectorService.detect(video, (msg) => setStatus(msg));

                    if (faces.length > 0) {
                        // Largest face logic if needed, but MaxFaces=1 is set
                        const face = faces[0];
                        const { box } = face;

                        // 2. Crop
                        const blob = await faceDetectorService.cropFace(video, box as any, 0.2);

                        if (blob) {
                            // 3. Upload & Analyze
                            uploadAndAnalyze(blob);
                            setDebugInfo(`Face detected! Conf: ${(face.box as any).score?.toFixed(2) || 'N/A'}`);

                            // Create preview URL
                            const url = URL.createObjectURL(blob);
                            setDebugImage(url);
                        }
                    } else {
                        setDebugInfo("No face detected");
                    }
                }
            } catch (err) {
                console.error("Processing error:", err);
                setStatus("Error: " + String(err));
            } finally {
                isProcessing.current = false;
            }
        }

        requestRef.current = requestAnimationFrame(processFrame);
    }, [isRecording, roomId, playerUuid, turnId]);

    useEffect(() => {
        if (isRecording) {
            requestRef.current = requestAnimationFrame(processFrame);
        }
        return () => {
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
        };
    }, [isRecording, processFrame]);

    useEffect(() => {
        startCamera();
        return () => stopCamera();
    }, []);

    const uploadAndAnalyze = async (imageBlob: Blob) => {
        const imageUuid = uuidv4();
        const firebasePath = `rooms/${roomId}/${playerUuid}/turns/${turnId}/images/${imageUuid}.jpg`;

        try {
            // Direct Upload to Firebase
            const storageRef = ref(storage, firebasePath);
            await uploadBytes(storageRef, imageBlob);

            // Trigger Step Functions via API Gateway
            const apiEndpoint = process.env.NEXT_PUBLIC_SFN_API_ENDPOINT;
            if (!apiEndpoint) {
                console.error("API Endpoint not configured");
                return;
            }

            // Input format for Step Functions
            const payload = {
                inputs: [{
                    room_id: roomId,
                    player_uuid: playerUuid,
                    turn_id: turnId,
                    count_number: countNumber,
                    image_uuid: imageUuid,
                    image_path: firebasePath,
                }]
            };

            // Call API (fire and forget? or wait?)
            // User said: "それぞれの画像について解析結果を処理、保存"
            // SF is async usually. 
            await fetch(`${apiEndpoint}/analyze`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            console.log("Uploaded and triggered analysis for", imageUuid);

        } catch (error) {
            console.error("Upload/Trigger failed:", error);
        }
    };

    return (
        <div className="flex flex-col items-center gap-4">
            <div className="relative rounded-2xl overflow-hidden shadow-lg border-4 border-indigo-500">
                <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-[640px] h-[480px] object-cover -scale-x-100 transform" // Mirror effect
                />
                <div className="absolute top-2 left-2 bg-black/60 text-white px-2 py-1 rounded text-xs font-mono max-w-[80%] whitespace-pre-wrap">
                    Status: {status}
                </div>
                <div className="absolute bottom-2 right-2 bg-black/50 text-white px-2 py-1 rounded text-xs font-mono">
                    {debugInfo}
                </div>
                {debugImage && (
                    <div className="absolute top-2 right-2 border-2 border-white rounded overflow-hidden bg-black">
                        <img
                            src={debugImage}
                            alt="Debug Face"
                            className="w-24 h-24 object-cover"
                        />
                    </div>
                )}
            </div>

            <div className="flex gap-4">
                <button
                    onClick={isRecording ? stopCamera : startCamera}
                    className={`px-6 py-2 rounded-full font-bold transition-all ${isRecording
                        ? "bg-red-500 hover:bg-red-600 text-white shadow-red-500/30"
                        : "bg-green-500 hover:bg-green-600 text-white shadow-green-500/30"
                        } shadow-lg`}
                >
                    {isRecording ? "Stop Camera" : "Start Camera"}
                </button>
            </div>
            {/* Load TensorFlow.js and MediaPipe dependencies */}
            {/* Load TensorFlow.js (Union Bundle) and MediaPipe dependencies */}
            {/* Load MediaPipe dependencies for MediaPipe Runtime */}
            <Script
                src="https://cdn.jsdelivr.net/npm/@mediapipe/face_detection"
                strategy="afterInteractive"
                onError={() => setStatus("Error loading @mediapipe/face_detection. Check network.")}
            />
            {/* TFJS Core is required by the wrapper even for MediaPipe runtime */}
            <Script
                src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs/dist/tf.min.js"
                strategy="afterInteractive"
                onError={() => setStatus("Error loading @tensorflow/tfjs. Check network.")}
            />
            {/* Load Face Detection Model Wrapper */}
            <Script
                src="https://cdn.jsdelivr.net/npm/@tensorflow-models/face-detection"
                strategy="afterInteractive"
                onError={() => setStatus("Error loading @tensorflow-models/face-detection. Check network.")}
            />
        </div>
    );
};

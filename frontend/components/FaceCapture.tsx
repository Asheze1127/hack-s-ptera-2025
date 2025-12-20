"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { faceDetectorService } from "../services/faceDetection";
import { ref as firebaseRef, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../lib/firebase";
import { v4 as uuidv4 } from "uuid";
import Script from "next/script";

export interface FaceCaptureHandle {
    startCapture: () => void;
    stopCapture: () => void;
}

interface FaceCaptureProps {
    roomId: string;
    playerUuid: string;
    turnId: string;
    countNumber: string;
    onAnalysisResult?: (result: any) => void;
    mode?: "realtime" | "batch";
    onBatchComplete?: (blobs: Blob[]) => void;
    className?: string; // Allow styling override
}

export const FaceCapture = React.forwardRef<FaceCaptureHandle, FaceCaptureProps>(({
    roomId,
    playerUuid,
    turnId,
    countNumber,
    onAnalysisResult,
    mode = "realtime",
    onBatchComplete,
    className
}, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [status, setStatus] = useState("Checking permissions...");
    const [debugInfo, setDebugInfo] = useState("");
    const [debugImage, setDebugImage] = useState<string | null>(null);

    const lastProcessTime = useRef<number>(0);
    const lastUploadTime = useRef<number>(0);
    const isProcessing = useRef<boolean>(false);
    const requestRef = useRef<number | null>(null);
    const batchBuffer = useRef<Blob[]>([]);

    React.useImperativeHandle(ref, () => ({
        startCapture: () => {
            if (!isRecording) startCamera();
        },
        stopCapture: () => {
            // In batch mode, stopping capture triggers the upload
            if (mode === "batch" && isRecording) {
                stopCameraAndUploadBatch();
            } else {
                stopCamera();
            }
        }
    }));

    const startCamera = async () => {
        try {
            // Reset buffer on start
            batchBuffer.current = [];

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
                    setStatus(mode === "batch" ? "Recording (Batch)..." : "Running");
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

    const stopCameraAndUploadBatch = async () => {
        stopCamera();
        if (batchBuffer.current.length > 0) {
            setStatus(`Uploading batch (${batchBuffer.current.length} images)...`);
            await uploadBatchAndAnalyze(batchBuffer.current);
            setStatus("Batch processing started.");
            if (onBatchComplete) onBatchComplete(batchBuffer.current);
        } else {
            setStatus("No faces detected in batch.");
        }
    };

    const processFrame = useCallback(async () => {
        if (!isRecording || !videoRef.current) return;

        const now = Date.now();
        // Detection Loop (0.5s)
        if (now - lastProcessTime.current >= 500 && !isProcessing.current) {
            isProcessing.current = true;
            lastProcessTime.current = now;

            try {
                const video = videoRef.current;
                if (video.readyState === video.HAVE_ENOUGH_DATA) {
                    // 1. Detect
                    const faces = await faceDetectorService.detect(video, (msg) => setStatus(msg));

                    if (faces.length > 0) {
                        const face = faces[0];
                        const { box } = face;

                        // Debug info
                        const score = (face.box as any).score?.toFixed(2) || 'N/A';
                        setDebugInfo(`Face detected! Conf: ${score}`);
                        if (Math.random() < 0.1) console.log(`Face detected. Conf: ${score}`);

                        if (mode === "batch") {
                            // --- BATCH MODE ---
                            // Always crop and buffer every 0.5s detection
                            const blob = await faceDetectorService.cropFace(video, box as any, 0.2);
                            if (blob) {
                                batchBuffer.current.push(blob);
                                setDebugInfo(`Buffered: ${batchBuffer.current.length}`);
                                // Optional: Safety limit
                                if (batchBuffer.current.length >= 20) {
                                    // Auto-stop if too many? Or just shift? Let's keep it simple for now.
                                }
                            }

                        } else {
                            // --- REALTIME MODE (Original) ---
                            // 5.0s Upload Loop
                            if (now - lastUploadTime.current >= 5000) {
                                lastUploadTime.current = now;
                                const blob = await faceDetectorService.cropFace(video, box as any, 0.2);
                                if (blob) {
                                    uploadAndAnalyze(blob);
                                    const url = URL.createObjectURL(blob);
                                    setDebugImage(url);
                                }
                            }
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
    }, [isRecording, roomId, playerUuid, turnId, mode]);

    useEffect(() => {
        if (isRecording) {
            requestRef.current = requestAnimationFrame(processFrame);
        }
        return () => {
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
        };
    }, [isRecording, processFrame]);

    // Clean up on unmount
    useEffect(() => {
        return () => stopCamera();
    }, []);

    const uploadAndAnalyze = async (imageBlob: Blob) => {
        const imageUuid = uuidv4();
        // User requested path to include count range (e.g. "5-7")
        const firebasePath = `rooms/${roomId}/${playerUuid}/turns/${countNumber}/images/${imageUuid}.jpg`;

        try {
            const storageRef = firebaseRef(storage, firebasePath);
            await uploadBytes(storageRef, imageBlob);

            const apiEndpoint = process.env.NEXT_PUBLIC_SFN_API_ENDPOINT;
            if (!apiEndpoint) return;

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

            await fetch(apiEndpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            console.log("Uploaded single image:", imageUuid);
        } catch (error) {
            console.error("Upload/Trigger failed:", error);
        }
    };

    const uploadBatchAndAnalyze = async (blobs: Blob[]) => {
        const apiEndpoint = process.env.NEXT_PUBLIC_SFN_API_ENDPOINT;
        if (!apiEndpoint) {
            console.error("API Endpoint not configured");
            return;
        }

        try {
            // Parallel Uploads
            const uploadPromises = blobs.map(async (blob) => {
                const imageUuid = uuidv4();
                // User requested path to include count range (e.g. "5-7")
                const firebasePath = `rooms/${roomId}/${playerUuid}/turns/${countNumber}/images/${imageUuid}.jpg`;
                const storageRef = firebaseRef(storage, firebasePath);
                await uploadBytes(storageRef, blob);
                return {
                    room_id: roomId,
                    player_uuid: playerUuid,
                    turn_id: turnId,
                    count_number: countNumber,
                    image_uuid: imageUuid,
                    image_path: firebasePath,
                };
            });

            const inputs = await Promise.all(uploadPromises);

            // Limited payload size check (optional)
            // Step Functions payload limit is 256KB for the inputs JSON. 
            // 10 items is small enough (metadata only).

            const payload = { inputs };

            await fetch(apiEndpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            console.log(`Triggered batch analysis for ${inputs.length} images`);

        } catch (error) {
            console.error("Batch upload failed:", error);
        }
    };

    return (
        <div className={`flex flex-col items-center gap-4 ${className || ''}`}>
            <div className="relative rounded-2xl overflow-hidden shadow-lg border-4 border-indigo-500 w-full h-full">
                <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-cover -scale-x-100 transform" // Mirror effect
                />
                <div className="absolute top-2 left-2 bg-black/60 text-white px-2 py-1 rounded text-xs font-mono max-w-[80%] whitespace-pre-wrap">
                    Status: {status}
                </div>
                <div className="absolute bottom-2 right-2 bg-black/50 text-white px-2 py-1 rounded text-xs font-mono">
                    {debugInfo}
                </div>
                {debugImage && !isRecording && (
                    // Show last processed image if not recording
                    <div className="absolute top-2 right-2 border-2 border-white rounded overflow-hidden bg-black">
                        <img
                            src={debugImage}
                            alt="Debug Face"
                            className="w-24 h-24 object-cover"
                        />
                    </div>
                )}
            </div>

            {/* In Batch mode, the parent controls the camera, so we hide the button? 
                Or keep it for manual testing/fallback. Let's keep it if mode is realtime. */}
            {mode === "realtime" && (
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
            )}

            {/* Dependencies */}
            <Script
                src="https://cdn.jsdelivr.net/npm/@mediapipe/face_detection"
                strategy="afterInteractive"
                onError={() => setStatus("Error loading @mediapipe/face_detection")}
            />
            <Script
                src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs/dist/tf.min.js"
                strategy="afterInteractive"
                onError={() => setStatus("Error loading @tensorflow/tfjs")}
            />
            <Script
                src="https://cdn.jsdelivr.net/npm/@tensorflow-models/face-detection"
                strategy="afterInteractive"
                onError={() => setStatus("Error loading @tensorflow-models/face-detection")}
            />
        </div>
    );
});
FaceCapture.displayName = "FaceCapture";

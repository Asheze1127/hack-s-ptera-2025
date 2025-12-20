// import * as faceDetection from "@tensorflow-models/face-detection";
// import "@tensorflow/tfjs-backend-webgl";
// import * as tf from "@tensorflow/tfjs-core";

declare global {
    interface Window {
        faceDetection: any;
        tf: any;
    }
}

export class FaceDetectorService {
    private detector: any = null;
    private modelLoadPromise: Promise<void> | null = null;
    private isLoaded: boolean = false;

    constructor() {
        // We don't load immediately in constructor because scripts might not be ready.
        // We load on first detect call or explicit load.
    }

    isModelLoaded(): boolean {
        return this.isLoaded;
    }

    async loadModel(onStatusUpdate?: (status: string) => void) {
        if (typeof window === "undefined") return;
        if (this.isLoaded) return;

        // Wait for MediaPipe FaceDetection global AND TFJS (required by wrapper)
        const checkGlobals = () => window.faceDetection && window.tf;

        onStatusUpdate?.("Loading scripts...");

        if (!checkGlobals()) {
            await new Promise<void>((resolve, reject) => {
                let attempts = 0;
                const timer = setInterval(() => {
                    attempts++;
                    const fd = window.faceDetection;
                    const tf = window.tf;

                    if (fd && tf) {
                        clearInterval(timer);
                        resolve();
                    } else if (attempts > 300) { // 30 seconds timeout
                        clearInterval(timer);
                        console.error("Timeout Details - Missing Globals:", {
                            faceDetection: !!fd,
                            tf: !!tf
                        });
                        reject(new Error(`Timeout loading globals (FD:${!!fd}, TF:${!!tf}). Check console for details.`));
                    }
                }, 100);
            });
        }

        const faceDetection = window.faceDetection;
        const tf = window.tf;

        onStatusUpdate?.("Initializing TFJS...");

        // Add safety check for tf.Tensor before calling tf.ready()
        try {
            if (!tf.Tensor) {
                console.warn("tf.Tensor not available yet, waiting...");
                await new Promise(resolve => setTimeout(resolve, 500));
            }

            await tf.ready();
            console.log(`TFJS Version: ${tf.version.tfjs}, Backend: ${tf.getBackend()}`);
        } catch (error) {
            console.error("Error initializing TensorFlow:", error);
            // Wait and retry once
            await new Promise(resolve => setTimeout(resolve, 1000));
            await tf.ready();
        }


        // Ensure backend is ready (webgl is preferred)
        if (tf.getBackend() !== 'webgl') {
            try {
                await tf.setBackend('webgl');
                console.log("Set backend to webgl");
            } catch (e) {
                console.warn("Failed to set webgl backend, continuing with default:", e);
            }
        }

        onStatusUpdate?.("Initializing MediaPipe model...");
        const model = faceDetection.SupportedModels.MediaPipeFaceDetector;
        const detectorConfig = {
            runtime: "mediapipe",
            solutionPath: "https://cdn.jsdelivr.net/npm/@mediapipe/face_detection",
            maxFaces: 1,
            modelType: "short",
        };
        this.detector = await faceDetection.createDetector(model, detectorConfig);
        console.log("Face Detector Model Loaded via MediaPipe Runtime");
        onStatusUpdate?.("Model Ready");
        this.isLoaded = true;
    }

    async detect(video: HTMLVideoElement, onStatusUpdate?: (status: string) => void): Promise<any[]> {
        if (!this.detector) {
            if (!this.modelLoadPromise) {
                this.modelLoadPromise = this.loadModel(onStatusUpdate);
            }
            try {
                await this.modelLoadPromise;
            } catch (error) {
                // Retry logic: Force reload if detection fails (e.g., context lost)
                if (String(error).includes("Tensor") || String(error).includes("undefined")) {
                    console.warn("Transient detection error (Tensor/Undefined), reloading detector...", error);
                    this.detector = null;
                    this.isLoaded = false;
                    this.modelLoadPromise = null;
                    // Add a small delay to allow scripts/state to stabilize
                    await new Promise(resolve => setTimeout(resolve, 500));
                } else {
                    console.error("Model load failed", error); // Changed from "Detection error" to "Model load failed" for clarity
                }
                onStatusUpdate?.("Model Load Failed: " + String(error)); // Keep status update
                return [];
            }
        }

        try {
            const faces = await this.detector.estimateFaces(video, {
                flipHorizontal: false,
            });
            return faces; // Returns simplified objects compared to typed lib, but structure is compatible
        } catch (error) {
            console.error("Detection error:", error);
            return [];
        }
    }

    /**
     * Crop the face from the video element based on the bounding box.
     * Adds margin.
     */
    async cropFace(
        video: HTMLVideoElement,
        box: any,
        marginRatio: number = 0.2
    ): Promise<Blob | null> {
        const { xMin, yMin, width, height } = box;

        // Correct coords just in case
        const x = Math.max(0, xMin);
        const y = Math.max(0, yMin);
        const videoW = video.videoWidth;
        const videoH = video.videoHeight;

        // Add margin
        const marginX = width * marginRatio;
        const marginY = height * marginRatio;

        let sx = x - marginX;
        let sy = y - marginY;
        let sWidth = width + marginX * 2;
        let sHeight = height + marginY * 2;

        // Clamp
        if (sx < 0) sx = 0;
        if (sy < 0) sy = 0;
        if (sx + sWidth > videoW) sWidth = videoW - sx;
        if (sy + sHeight > videoH) sHeight = videoH - sy;

        if (sWidth <= 0 || sHeight <= 0) return null;

        // Draw to canvas
        const canvas = document.createElement("canvas");
        canvas.width = sWidth;
        canvas.height = sHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;

        ctx.drawImage(video, sx, sy, sWidth, sHeight, 0, 0, sWidth, sHeight);

        return new Promise((resolve) => {
            canvas.toBlob((blob) => {
                resolve(blob);
            }, "image/jpeg", 0.9);
        });
    }
}

export const faceDetectorService = new FaceDetectorService();

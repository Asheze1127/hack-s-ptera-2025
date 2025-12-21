/**
 * 音声係数（voice_coef）計算サービス
 * 
 * 音声Blobから音量と高音成分を解析し、1.0〜2.0の係数を算出
 */

export type VoiceDebug = {
    rms_mean: number;
    centroid_hz: number;
    S_vol: number;
    S_high: number;
    S_voice: number;
};

export type VoiceCoefResult = {
    voice_coef: number;
    debug: VoiceDebug;
};

/**
 * 音声Blobから voice_coef を計算
 * @param audioBlob 録音した音声Blob
 * @returns voice_coef (1.0-2.0) とデバッグ情報
 */
export async function calculateVoiceCoef(audioBlob: Blob): Promise<VoiceCoefResult> {
    try {
        // AudioContextでデコード
        const audioContext = new AudioContext();
        const arrayBuffer = await audioBlob.arrayBuffer();
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

        // モノラルに変換（複数チャンネルの場合は平均）
        const channelData = audioBuffer.getChannelData(0);

        // 音量計算（RMS: Root Mean Square）
        const rms_mean = calculateRMS(channelData);

        // 無音判定：RMSが非常に小さい場合はボーナス0点
        if (rms_mean < 0.01) {
            console.log("🔇 Silent audio detected, returning voice_bonus = 0");
            return {
                voice_coef: 0,
                debug: {
                    rms_mean,
                    centroid_hz: 0,
                    S_vol: 0,
                    S_high: 0,
                    S_voice: 0,
                },
            };
        }

        // 高音成分計算（スペクトル重心）
        const centroid_hz = calculateSpectralCentroid(channelData, audioBuffer.sampleRate);

        // 正規化
        const S_vol = clamp((rms_mean - 0.02) / (0.10 - 0.02), 0, 1);
        const S_high = clamp((centroid_hz - 800) / (2200 - 800), 0, 1);

        // 合成
        const S_voice = 0.5 * S_vol + 0.5 * S_high;

        // ボーナス点（0〜10点）
        const voice_bonus = S_voice * 10;

        const debug: VoiceDebug = {
            rms_mean,
            centroid_hz,
            S_vol,
            S_high,
            S_voice,
        };

        return { voice_coef: voice_bonus, debug };

    } catch (error) {
        console.error("Voice coef calculation failed:", error);
        // エラー時はボーナス0点
        return {
            voice_coef: 0,
            debug: {
                rms_mean: 0,
                centroid_hz: 0,
                S_vol: 0,
                S_high: 0,
                S_voice: 0,
            },
        };
    }
}

/**
 * RMS（音量）計算
 */
function calculateRMS(samples: Float32Array): number {
    if (samples.length === 0) return 0;

    let sum = 0;
    for (let i = 0; i < samples.length; i++) {
        sum += samples[i] * samples[i];
    }
    return Math.sqrt(sum / samples.length);
}

/**
 * スペクトル重心計算（簡易版）
 * FFTの代わりに、高周波成分の割合で近似
 */
function calculateSpectralCentroid(samples: Float32Array, sampleRate: number): number {
    if (samples.length === 0) return 0;

    // 簡易実装：高周波成分を推定
    // 実際のFFTは重いので、サンプル間の変化率で代用
    let totalEnergy = 0;
    let weightedSum = 0;

    for (let i = 1; i < samples.length; i++) {
        const diff = Math.abs(samples[i] - samples[i - 1]);
        const energy = diff * diff;
        totalEnergy += energy;
        // 変化が大きい = 高周波成分が多い
        weightedSum += energy * i;
    }

    if (totalEnergy === 0) return 0;

    // 正規化して周波数に変換（簡易）
    const normalizedCentroid = weightedSum / totalEnergy / samples.length;
    const estimatedHz = normalizedCentroid * sampleRate;

    // 現実的な範囲にクランプ
    return clamp(estimatedHz, 0, 4000);
}

/**
 * 値を範囲内にクランプ
 */
function clamp(value: number, min: number, max: number): number {
    if (isNaN(value)) return min;
    return Math.max(min, Math.min(max, value));
}

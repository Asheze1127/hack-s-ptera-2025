"""
顔ランドマーク検出 & 歪みスコア算出モジュール
"""

import cv2
import numpy as np
import mediapipe as mp
from typing import Optional, Dict, List, Tuple
from dataclasses import dataclass


@dataclass
class FaceMetrics:
    """顔の歪み指標"""

    jaw_drop: float  # 口の開き
    asymmetry: float  # 左右非対称度
    brow_raise: float  # 眉の上がり
    total_distortion: float  # 総合歪みスコア


class FaceAnalyzer:
    """顔ランドマーク検出 & 分析クラス"""

    # MediaPipe Face Meshの重要ランドマークインデックス
    # 参考: https://github.com/google/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model_uv_visualization.png

    # 口周り
    LIPS_UPPER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291]
    LIPS_LOWER = [146, 91, 181, 84, 17, 314, 405, 321, 375, 291]
    MOUTH_OUTLINE = LIPS_UPPER + LIPS_LOWER

    # 左目（画像上では右側）
    LEFT_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133]
    LEFT_EYE_TOP = [159, 145]
    LEFT_EYE_BOTTOM = [145, 153]

    # 右目（画像上では左側）
    RIGHT_EYE = [362, 382, 381, 380, 374, 373, 390, 249, 263]
    RIGHT_EYE_TOP = [386, 374]
    RIGHT_EYE_BOTTOM = [374, 380]

    # 左眉
    LEFT_EYEBROW = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46]

    # 右眉
    RIGHT_EYEBROW = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]

    # 顔の輪郭（幅・高さ計測用）
    FACE_OVAL = [
        10,
        338,
        297,
        332,
        284,
        251,
        389,
        356,
        454,
        323,
        361,
        288,
        397,
        365,
        379,
        378,
        400,
        377,
        152,
        148,
        176,
        149,
        150,
        136,
        172,
        58,
        132,
        93,
        234,
        127,
        162,
        21,
        54,
        103,
        67,
        109,
    ]

    def __init__(self):
        """初期化"""
        self.mp_face_mesh = mp.solutions.face_mesh
        self.face_mesh = self.mp_face_mesh.FaceMesh(
            static_image_mode=True,
            max_num_faces=1,
            refine_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5,
        )

    def detect_landmarks(self, image: np.ndarray) -> Optional[np.ndarray]:
        """
        顔ランドマークを検出

        Args:
            image: BGR画像（OpenCV形式）

        Returns:
            landmarks: (468, 3) のNumPy配列 [x, y, z]、検出失敗時はNone
        """
        # RGB変換
        image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)

        # 検出
        results = self.face_mesh.process(image_rgb)

        if not results.multi_face_landmarks:
            return None

        # 最初の顔のランドマークを取得
        face_landmarks = results.multi_face_landmarks[0]

        # NumPy配列に変換（正規化座標 0-1）
        h, w = image.shape[:2]
        landmarks = np.array([[lm.x, lm.y, lm.z] for lm in face_landmarks.landmark])

        return landmarks

    def generate_svg(
        self, landmarks: np.ndarray, width: int = 500, height: int = 500
    ) -> str:
        """
        ランドマークからSVG線画を生成

        Args:
            landmarks: (468, 3) のランドマーク配列
            width: SVGの幅
            height: SVGの高さ

        Returns:
            SVG文字列
        """
        # 座標をSVGスケールに変換
        points = landmarks[:, :2] * [width, height]

        def points_to_polyline(indices: List[int], color: str) -> str:
            """インデックスリストからpolyline要素を生成"""
            coords = " ".join(
                [f"{points[i][0]:.1f},{points[i][1]:.1f}" for i in indices]
            )
            return f'<polyline points="{coords}" fill="none" stroke="{color}" stroke-width="2"/>'

        # SVG要素を生成
        svg_parts = [
            f'<svg width="{width}" height="{height}" xmlns="http://www.w3.org/2000/svg">',
            f'<rect width="{width}" height="{height}" fill="white"/>',
            # 口（赤）
            points_to_polyline(self.MOUTH_OUTLINE, "red"),
            # 左目（青）
            points_to_polyline(self.LEFT_EYE, "blue"),
            # 右目（青）
            points_to_polyline(self.RIGHT_EYE, "blue"),
            # 左眉（緑）
            points_to_polyline(self.LEFT_EYEBROW, "green"),
            # 右眉（緑）
            points_to_polyline(self.RIGHT_EYEBROW, "green"),
            "</svg>",
        ]

        return "\n".join(svg_parts)

    def calculate_metrics(
        self, landmarks: np.ndarray, baseline: Optional[np.ndarray] = None
    ) -> FaceMetrics:
        """
        顔の歪み指標を計算

        Args:
            landmarks: 現在のランドマーク
            baseline: ベースライン（通常顔）のランドマーク

        Returns:
            FaceMetrics: 歪み指標
        """
        # 顔の幅・高さを計算（正規化用）
        face_points = landmarks[self.FACE_OVAL]
        face_width = np.max(face_points[:, 0]) - np.min(face_points[:, 0])
        face_height = np.max(face_points[:, 1]) - np.min(face_points[:, 1])

        # ① 口の開き（jaw_drop）
        upper_lip = np.mean(landmarks[self.LIPS_UPPER], axis=0)
        lower_lip = np.mean(landmarks[self.LIPS_LOWER], axis=0)
        mouth_opening = np.linalg.norm(upper_lip - lower_lip)
        jaw_drop = mouth_opening / face_width

        # ② 左右非対称（asymmetry）
        # 左右の目の開き
        left_eye_top = np.mean(landmarks[self.LEFT_EYE_TOP], axis=0)
        left_eye_bottom = np.mean(landmarks[self.LEFT_EYE_BOTTOM], axis=0)
        left_eye_opening = np.linalg.norm(left_eye_top - left_eye_bottom)

        right_eye_top = np.mean(landmarks[self.RIGHT_EYE_TOP], axis=0)
        right_eye_bottom = np.mean(landmarks[self.RIGHT_EYE_BOTTOM], axis=0)
        right_eye_opening = np.linalg.norm(right_eye_top - right_eye_bottom)

        eye_asymmetry = abs(left_eye_opening - right_eye_opening) / face_height

        # 左右の眉の高さ
        left_brow_y = np.mean(landmarks[self.LEFT_EYEBROW][:, 1])
        right_brow_y = np.mean(landmarks[self.RIGHT_EYEBROW][:, 1])
        brow_asymmetry = abs(left_brow_y - right_brow_y) / face_height

        asymmetry = eye_asymmetry + brow_asymmetry

        # ③ 眉の上がり（brow_raise）
        left_eye_center_y = np.mean(landmarks[self.LEFT_EYE][:, 1])
        right_eye_center_y = np.mean(landmarks[self.RIGHT_EYE][:, 1])
        eyes_center_y = (left_eye_center_y + right_eye_center_y) / 2
        brows_center_y = (left_brow_y + right_brow_y) / 2

        brow_eye_distance = abs(eyes_center_y - brows_center_y) / face_height
        brow_raise = brow_eye_distance

        # ベースラインとの差分を計算
        if baseline is not None:
            baseline_metrics = self.calculate_metrics(baseline, baseline=None)
            jaw_drop = abs(jaw_drop - baseline_metrics.jaw_drop)
            asymmetry = abs(asymmetry - baseline_metrics.asymmetry)
            brow_raise = abs(brow_raise - baseline_metrics.brow_raise)

        # 総合歪みスコア（重み付け合計）
        total_distortion = (
            jaw_drop * 2.0  # 口の開きは重要
            + asymmetry * 1.5  # 非対称も重要
            + brow_raise * 1.0  # 眉の上がり
        )

        return FaceMetrics(
            jaw_drop=float(jaw_drop),
            asymmetry=float(asymmetry),
            brow_raise=float(brow_raise),
            total_distortion=float(total_distortion),
        )

    def get_landmark_summary(self, landmarks: np.ndarray) -> Dict:
        """
        ランドマークから数値的な特徴を抽出（AI用）

        Args:
            landmarks: ランドマーク配列

        Returns:
            数値化された特徴量
        """
        # 各パーツの中心座標と範囲を計算
        mouth_center = np.mean(landmarks[self.MOUTH_OUTLINE], axis=0)
        mouth_width = np.max(landmarks[self.MOUTH_OUTLINE][:, 0]) - np.min(
            landmarks[self.MOUTH_OUTLINE][:, 0]
        )
        mouth_height = np.max(landmarks[self.MOUTH_OUTLINE][:, 1]) - np.min(
            landmarks[self.MOUTH_OUTLINE][:, 1]
        )

        left_eye_center = np.mean(landmarks[self.LEFT_EYE], axis=0)
        left_eye_width = np.max(landmarks[self.LEFT_EYE][:, 0]) - np.min(
            landmarks[self.LEFT_EYE][:, 0]
        )
        left_eye_height = np.max(landmarks[self.LEFT_EYE][:, 1]) - np.min(
            landmarks[self.LEFT_EYE][:, 1]
        )

        right_eye_center = np.mean(landmarks[self.RIGHT_EYE], axis=0)
        right_eye_width = np.max(landmarks[self.RIGHT_EYE][:, 0]) - np.min(
            landmarks[self.RIGHT_EYE][:, 0]
        )
        right_eye_height = np.max(landmarks[self.RIGHT_EYE][:, 1]) - np.min(
            landmarks[self.RIGHT_EYE][:, 1]
        )

        left_brow_center = np.mean(landmarks[self.LEFT_EYEBROW], axis=0)
        right_brow_center = np.mean(landmarks[self.RIGHT_EYEBROW], axis=0)

        return {
            "mouth": {
                "center_x": float(mouth_center[0]),
                "center_y": float(mouth_center[1]),
                "width": float(mouth_width),
                "height": float(mouth_height),
                "aspect_ratio": (
                    float(mouth_height / mouth_width) if mouth_width > 0 else 0
                ),
            },
            "left_eye": {
                "center_x": float(left_eye_center[0]),
                "center_y": float(left_eye_center[1]),
                "width": float(left_eye_width),
                "height": float(left_eye_height),
                "openness": (
                    float(left_eye_height / left_eye_width) if left_eye_width > 0 else 0
                ),
            },
            "right_eye": {
                "center_x": float(right_eye_center[0]),
                "center_y": float(right_eye_center[1]),
                "width": float(right_eye_width),
                "height": float(right_eye_height),
                "openness": (
                    float(right_eye_height / right_eye_width)
                    if right_eye_width > 0
                    else 0
                ),
            },
            "left_brow": {
                "center_x": float(left_brow_center[0]),
                "center_y": float(left_brow_center[1]),
                "distance_from_eye": float(
                    abs(left_brow_center[1] - left_eye_center[1])
                ),
            },
            "right_brow": {
                "center_x": float(right_brow_center[0]),
                "center_y": float(right_brow_center[1]),
                "distance_from_eye": float(
                    abs(right_brow_center[1] - right_eye_center[1])
                ),
            },
        }

    def analyze_face(
        self, image: np.ndarray, baseline: Optional[np.ndarray] = None
    ) -> Optional[Dict]:
        """
        顔画像を分析してJSON形式で結果を返す

        Args:
            image: 顔画像（BGR）
            baseline: ベースラインランドマーク

        Returns:
            分析結果のDict、検出失敗時はNone
        """
        # ランドマーク検出
        landmarks = self.detect_landmarks(image)

        if landmarks is None:
            return None

        # 歪みスコア計算
        metrics = self.calculate_metrics(landmarks, baseline)

        # ランドマーク特徴量抽出
        landmark_features = self.get_landmark_summary(landmarks)

        return {
            "metrics": {
                "jaw_drop": metrics.jaw_drop,
                "asymmetry": metrics.asymmetry,
                "brow_raise": metrics.brow_raise,
                "total_distortion": metrics.total_distortion,
            },
            "features": landmark_features,
            "description": self._generate_description(metrics, landmark_features),
        }

    def _generate_description(self, metrics: FaceMetrics, features: Dict) -> str:
        """
        数値から人間が読める説明文を生成（AI用のコンテキスト）

        Args:
            metrics: 歪み指標
            features: ランドマーク特徴量

        Returns:
            説明文
        """
        descriptions = []

        # 口の状態
        if metrics.jaw_drop > 0.15:
            descriptions.append(
                f"口が大きく開いている（開き度: {metrics.jaw_drop:.2f}）"
            )
        elif metrics.jaw_drop > 0.08:
            descriptions.append(f"口が少し開いている（開き度: {metrics.jaw_drop:.2f}）")
        else:
            descriptions.append(f"口は閉じている（開き度: {metrics.jaw_drop:.2f}）")

        # 口の形状
        mouth_aspect = features["mouth"]["aspect_ratio"]
        if mouth_aspect > 0.8:
            descriptions.append("口は縦に開いている")
        elif mouth_aspect < 0.3:
            descriptions.append("口は横に広がっている")

        # 目の状態
        left_openness = features["left_eye"]["openness"]
        right_openness = features["right_eye"]["openness"]

        if abs(left_openness - right_openness) > 0.1:
            descriptions.append(
                f"左右の目の開き方が異なる（非対称度: {metrics.asymmetry:.2f}）"
            )

        if left_openness < 0.15 or right_openness < 0.15:
            descriptions.append("片目または両目が細められている")

        # 眉の状態
        if metrics.brow_raise > 0.15:
            descriptions.append(
                f"眉が大きく上がっている（上がり度: {metrics.brow_raise:.2f}）"
            )
        elif metrics.brow_raise > 0.10:
            descriptions.append(
                f"眉が少し上がっている（上がり度: {metrics.brow_raise:.2f}）"
            )

        # 総合評価
        if metrics.total_distortion > 0.5:
            descriptions.append(
                f"顔が大きく歪んでいる（総合スコア: {metrics.total_distortion:.2f}）"
            )
        elif metrics.total_distortion > 0.3:
            descriptions.append(
                f"顔が歪んでいる（総合スコア: {metrics.total_distortion:.2f}）"
            )
        elif metrics.total_distortion > 0.15:
            descriptions.append(
                f"顔が少し歪んでいる（総合スコア: {metrics.total_distortion:.2f}）"
            )
        else:
            descriptions.append(
                f"顔は自然な状態（総合スコア: {metrics.total_distortion:.2f}）"
            )

        return "、".join(descriptions)

    def __del__(self):
        """クリーンアップ"""
        self.face_mesh.close()


# テスト用
if __name__ == "__main__":
    import sys

    if len(sys.argv) < 2:
        print("Usage: python face_analyzer.py <image_path>")
        sys.exit(1)

    # 画像読み込み
    image_path = sys.argv[1]
    image = cv2.imread(image_path)

    if image is None:
        print(f"Failed to load image: {image_path}")
        sys.exit(1)

    # 分析
    analyzer = FaceAnalyzer()
    result = analyzer.analyze_face(image)

    if result is None:
        print("No face detected")
        sys.exit(1)

    # 結果表示
    print("=== Face Analysis Result ===")
    print(f"\n【歪みスコア】")
    print(f"  Jaw Drop: {result['metrics']['jaw_drop']:.4f}")
    print(f"  Asymmetry: {result['metrics']['asymmetry']:.4f}")
    print(f"  Brow Raise: {result['metrics']['brow_raise']:.4f}")
    print(f"  Total Distortion: {result['metrics']['total_distortion']:.4f}")

    print(f"\n【特徴量】")
    print(
        f"  口: 幅={result['features']['mouth']['width']:.3f}, 高さ={result['features']['mouth']['height']:.3f}"
    )
    print(f"  左目: 開き度={result['features']['left_eye']['openness']:.3f}")
    print(f"  右目: 開き度={result['features']['right_eye']['openness']:.3f}")

    print(f"\n【説明】")
    print(f"  {result['description']}")

    # JSON保存
    import json

    json_path = image_path.replace(".jpg", "_analysis.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    print(f"\nJSON saved to: {json_path}")

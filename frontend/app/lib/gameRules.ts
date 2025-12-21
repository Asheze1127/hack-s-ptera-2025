// app/lib/gameRules.ts
export function mustBeBaka(start: number, advance: number): boolean {
  for (let i = 1; i <= advance; i++) {
    const n = start + i;
    if (n % 4 === 0 || n.toString().includes("4")) {
      return true;
    }
  }
  return false;
}

export function nextCount(current: number, advance: number): number {
  return current + advance; // 上限なし（目標カウントで終了判定）
}

export function isGameFinished(count: number, targetCount: number = 20): boolean {
  return count >= targetCount;
}

export function nextPlayer(p: "p1" | "p2"): "p1" | "p2" {
  return p === "p1" ? "p2" : "p1";
}

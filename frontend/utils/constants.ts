export const isBakaNumber = (num: number): boolean => {
    if (num === 0) return false;
    return num % 4 === 0 || num.toString().includes("4");
};

type CommentCategory = "high" | "mid" | "low" | "fail";

export const AI_COMMENTS: Record<CommentCategory, string[]> = {
    high: [
        "素晴らしいアホ面だ！！",
        "その発想はなかった！合格！",
        "脳細胞が死滅している！最高！",
        "4も喜んでおるわ！",
    ],
    mid: [
        "もっとアホになれるはずだ！",
        "声はいいが、目が死んでいる！",
        "普通のアホだな！",
    ],
    low: [
        "恥じらっている場合か！",
        "中途半端なアホが一番寒い！",
        "計算が見え透いているぞ！",
        "出直してこい！",
    ],
    fail: ["真面目か！！", "そこで素に戻るな！", "帰れ！！"],
};

export const getRandomComment = (score: number): string => {
    if (score >= 8.5)
        return AI_COMMENTS.high[
            Math.floor(Math.random() * AI_COMMENTS.high.length)
        ];
    if (score >= 5.0)
        return AI_COMMENTS.mid[
            Math.floor(Math.random() * AI_COMMENTS.mid.length)
        ];
    return AI_COMMENTS.low[Math.floor(Math.random() * AI_COMMENTS.low.length)];
};

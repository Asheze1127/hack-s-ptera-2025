// app/components/game/ResultPanel.tsx
type Props = {
    resultText?: string;
};

export default function ResultPanel({resultText}: Props) {
    if (!resultText) return null;

    return (
        <div className="cartoon-card bg-primary text-white p-4 animate-in slide-in-from-bottom-2 fade-in duration-300">
            <h4 className="font-black text-black text-xl mb-2 flex items-center gap-2 border-b-2 border-black">
                <span>💥</span> 結果
            </h4>
            <p className="font-comic text-xl text-black font-bold drop-shadow-sm">
                {resultText}
            </p>
        </div>
    );
}

// app/components/game/ControlPanel.tsx
type Props = {
    onSubmit: () => void;
};

export default function ControlPanel({onSubmit}: Props) {
    return (
        <div className="mt-8 flex justify-center">
            <button
                onClick={onSubmit}
                className="cartoon-btn px-8 py-4 bg-secondary text-black text-xl uppercase tracking-widest hover:bg-yellow-400"
            >
                <span className="flex items-center gap-2">
                    <span>⚔️</span>
                    SUBMIT TURN
                </span>
            </button>
        </div>
    );
}

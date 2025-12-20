// app/components/game/AdvanceSelector.tsx
import {Minus, Plus} from "lucide-react";

type Props = {
    value: number;
    onChange: (value: number) => void;
    disabled?: boolean;
};

export default function AdvanceSelector({value, onChange, disabled}: Props) {
    const increment = () => {
        if (value < 5) onChange(value + 1);
    };

    const decrement = () => {
        if (value > 1) onChange(value - 1);
    };

    return (
        <div className="cartoon-card p-4 flex flex-col items-center gap-2 bg-white">
            <div className="font-comic text-xs uppercase tracking-widest border-b-2 border-black">
                進める数
            </div>
            <div className="flex items-center gap-4">
                <button
                    onClick={decrement}
                    disabled={disabled || value <= 1}
                    className="cartoon-btn w-10 h-10 flex items-center justify-center bg-gray-200 hover:bg-gray-300 disabled:opacity-50 disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0"
                >
                    <Minus className="w-5 h-5 text-black stroke-3" />
                </button>

                <div className="w-16 h-16 rounded-full border-4 border-black bg-accent flex items-center justify-center shadow-[4px_4px_0_0_black] relative">
                    <span className="text-4xl font-comic text-black">
                        {value}
                    </span>
                </div>

                <button
                    onClick={increment}
                    disabled={disabled || value >= 5}
                    className="cartoon-btn w-10 h-10 flex items-center justify-center bg-gray-200 hover:bg-gray-300 disabled:opacity-50 disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0"
                >
                    <Plus className="w-5 h-5 text-black stroke-3" />
                </button>
            </div>
        </div>
    );
}

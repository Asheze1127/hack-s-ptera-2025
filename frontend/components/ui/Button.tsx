import React from "react";

type ButtonVariant = "primary" | "secondary" | "blue" | "action";
type ButtonSize = "normal" | "large";

interface ButtonProps {
    children: React.ReactNode;
    onClick: () => void;
    disabled?: boolean;
    className?: string;
    variant?: ButtonVariant;
    size?: ButtonSize;
}

const Button: React.FC<ButtonProps> = ({
    children,
    onClick,
    disabled = false,
    className = "",
    variant = "primary",
    size = "normal",
}) => {
    const baseStyle =
        "rounded-full font-black transition-all transform active:scale-95 shadow-[0_4px_0_0_rgba(0,0,0,0.2)] active:shadow-none active:translate-y-1 border-2";
    const sizeStyle =
        size === "large" ? "px-8 py-4 text-2xl" : "px-6 py-3 text-lg";

    const variants: Record<ButtonVariant, string> = {
        primary: "bg-red-600 border-red-800 text-white hover:bg-red-500",
        secondary: "bg-white border-gray-300 text-gray-800 hover:bg-gray-50",
        blue: "bg-blue-600 border-blue-800 text-white hover:bg-blue-500",
        action: "bg-yellow-400 border-yellow-600 text-black hover:bg-yellow-300",
    };

    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className={`${baseStyle} ${sizeStyle} ${variants[variant]} ${disabled ? "opacity-50 cursor-not-allowed grayscale" : ""} ${className}`}
        >
            {children}
        </button>
    );
};

export default Button;

import React from "react";

interface PanelProps {
    children: React.ReactNode;
    className?: string;
    highlight?: boolean;
}

const Panel: React.FC<PanelProps> = ({
    children,
    className = "",
    highlight = false,
}) => (
    <div
        className={`bg-white border-4 ${highlight ? "border-red-500 shadow-red-200" : "border-gray-200"} rounded-3xl p-6 shadow-xl ${className}`}
    >
        {children}
    </div>
);

export default Panel;

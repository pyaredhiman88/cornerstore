import type { ComponentProps } from "react";

const VARIANTS = {
    primary: "bg-brand text-white hover:bg-brand-dark",
    secondary: "border-2 border-brand bg-white text-brand hover:bg-paper",
    danger: "bg-sale text-white hover:bg-red-800"
};
const BASE = "rounded-lg px-4 py-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

interface ButtonProps extends ComponentProps<"button"> {
    variant?: "primary" | "secondary" | "danger";
    loading?: boolean;
}

function Button({ children, variant = "primary", type = "button", loading = false, disabled, ...props }: ButtonProps) {
    return (
        <button type={type} className={`${BASE} ${VARIANTS[variant]}`} disabled={disabled || loading} {...props}>
            {loading ? "Sending..." : children}
        </button>
    );
}

export default Button;

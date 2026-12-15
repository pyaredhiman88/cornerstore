const TONES = {
    sale: "bg-sale text-white",
    neutral: "bg-line text-ink",
    warning: "bg-amber-200 text-ink",
    brand: "bg-brand text-white",
    success: "bg-green-700 text-white"
};

function Badge({ children, tone = "neutral" }) {
    return <span className={`rounded-full px-2 py-0.5 text-sm font-bold ${TONES[tone]}`}>{children}</span>;
}

export default Badge;

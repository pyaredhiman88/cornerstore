// "15.99" → 1599. Never by multiplying a decimal by a hundred (0.1 + 0.2 isn't 0.3):
// split the text at the point and build the whole number from the two parts.
export function dollarsToCents(text) {
    const match = String(text).trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
    if (!match) return NaN;
    return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

export function centsToDollars(cents) {
    return (cents / 100).toFixed(2);
}

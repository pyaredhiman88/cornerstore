// A CSV file a spreadsheet opens as plain text: RFC 4180 quoting, CRLF line ends.
// A cell that starts with = + - @ (or a tab or return) is a formula to Excel and Sheets,
// so it gets a leading apostrophe: a product named "=HYPERLINK(...)" stays a name.
export function csvCell(value) {
    if (value === null || value === undefined) return "";
    let text = value instanceof Date ? value.toISOString() : String(value);
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(header, rows) {
    return [header, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

import { useAuthStore } from "../stores/authStore";

const BASE = import.meta.env.VITE_API_URL + "/api/v1";
// a plain link to an API address, for files the browser opens itself (an invoice): the cookie goes with it
export const apiUrl = path => BASE + path;

export class ApiError extends Error {
    constructor(message, status, code, fields) {
        super(message);
        this.status = status;
        this.code = code;
        this.fields = fields;
    }
}

/**
 * Every request to our API goes through here: the address, the cookie, JSON, and our error shape
 * @param {string} path
 * @param {{ method?: string, body?: unknown, headers?: Record<string, string> }} [options]
 */
export async function api(path, { method = "GET", body, headers = {} } = {}) {
    const response = await fetch(BASE + path, {
        method,
        credentials: "include",
        headers: body ? { "Content-Type": "application/json", ...headers } : headers,
        body: body ? JSON.stringify(body) : undefined
    });
    if (response.status === 204) return null;
    const data = await response.json().catch(() => null);
    if (!response.ok) {
        const error = data?.error ?? {};
        // An admin endpoint said no: the role may have changed while the page was open
        if (path.startsWith("/admin") && (response.status === 401 || response.status === 403)) {
            useAuthStore.getState().loadUser();
        }
        throw new ApiError(error.message ?? "Something went wrong", response.status, error.code, error.fields);
    }
    return data;
}

// A file goes as multipart form data. We don't set Content-Type: the browser does, with the boundary it needs.
export async function sendForm(path, form) {
    const response = await fetch(BASE + path, { method: "POST", credentials: "include", body: form });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(data?.error?.message ?? "Something went wrong", response.status, data?.error?.code);
    return data;
}

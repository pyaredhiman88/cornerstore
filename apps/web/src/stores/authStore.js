import { create } from "zustand";
import { api } from "../lib/api";
import { useCartStore } from "./cartStore";

// Who's signed in, for showing things. Never the token: that stays in a cookie JavaScript can't read.
export const useAuthStore = create(set => ({
    user: null,
    status: "loading",   // "loading", "signedIn" or "signedOut"
    loadUser: async () => {
        try {
            set({ user: await api("/me"), status: "signedIn" });
            await useCartStore.getState().load();
        } catch {
            set({ user: null, status: "signedOut" });
        }
    },
    login: async (email, password) => {
        const result = await api("/auth/login", { method: "POST", body: { email, password } });
        if (result.twoStep) return result;
        await useCartStore.getState().signedIn();
        set({ user: result, status: "signedIn" });
        return result;
    },
    finishTwoStep: async code => {
        const user = await api("/auth/two-step/verify", { method: "POST", body: { code } });
        await useCartStore.getState().signedIn();
        set({ user, status: "signedIn" });
    },
    finishRecovery: async code => {
        const user = await api("/auth/two-step/recover", { method: "POST", body: { code } });
        await useCartStore.getState().signedIn();
        set({ user, status: "signedIn" });
        return user;
    },
    register: async (name, email, password) => {
        const user = await api("/auth/register", { method: "POST", body: { name, email, password } });
        await useCartStore.getState().signedIn();
        set({ user, status: "signedIn" });
    },
    logout: async () => {
        await api("/auth/logout", { method: "POST" });
        useCartStore.getState().signedOut();
        set({ user: null, status: "signedOut" });
    }
}));

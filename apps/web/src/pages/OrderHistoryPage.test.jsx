import { afterEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import OrderHistoryPage from "./OrderHistoryPage";

// No server in a component test: fetch answers with whatever this test chooses
function answer(status, body) {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })));
}
afterEach(() => vi.unstubAllGlobals());

const show = () => render(<MemoryRouter><OrderHistoryPage /></MemoryRouter>);

it("says it's loading, then lists the orders", async () => {
    answer(200, { items: [{ id: 2, createdAt: "2026-12-01T10:00:00Z", status: "paid", total: 6900 }] });
    show();
    expect(screen.getByRole("status")).toHaveTextContent("Loading your orders");
    expect(await screen.findByRole("link", { name: "Order 2" })).toBeInTheDocument();
});

it("says so when there are no orders", async () => {
    answer(200, { items: [] });
    show();
    expect(await screen.findByText(/haven't placed any orders yet/)).toBeInTheDocument();
});

it("shows the error with a Try again button", async () => {
    answer(500, { error: { code: "SERVER_ERROR", message: "Something went wrong" } });
    show();
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
});

it("tries again when Try again is clicked", async () => {
    answer(500, { error: { code: "SERVER_ERROR", message: "Something went wrong" } });
    show();
    const user = userEvent.setup();
    await screen.findByRole("alert");
    answer(200, { items: [] });
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/haven't placed any orders yet/)).toBeInTheDocument();
});

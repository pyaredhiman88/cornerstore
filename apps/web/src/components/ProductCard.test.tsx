import { beforeEach, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductCard from "./ProductCard";
import { useCartStore } from "../stores/cartStore";

const mug = { id: 5, name: "Coffee Mug", slug: "coffee-mug", price: 1200, image: "/mug.webp", onSale: false };

beforeEach(() => {
    useCartStore.setState({ items: [] });
});

it("shows the name and the price", () => {
    render(<ProductCard product={mug} />);
    expect(screen.getByRole("heading", { name: "Coffee Mug" })).toBeInTheDocument();
    expect(screen.getByText("$12.00")).toBeInTheDocument();
});

it("puts the mug in the cart when the button is clicked", async () => {
    const user = userEvent.setup();
    render(<ProductCard product={mug} />);
    await user.click(screen.getByRole("button", { name: /add to cart/i }));
    expect(useCartStore.getState().items).toEqual([{ productId: 5, quantity: 1 }]);
});

it("shows no Sale label on a product that isn't on sale", () => {
    render(<ProductCard product={mug} />);
    expect(screen.queryByText("Sale")).not.toBeInTheDocument();
});

import type { Product } from "../../types";

const mug: Product = { id: 5, slug: "coffee-mug", name: "Coffee Mug", price: 12, image: "/images/mug.svg", onSale: false };
console.log(mug.price);

type ProductShape = {
    id: number;
    name: string;
};

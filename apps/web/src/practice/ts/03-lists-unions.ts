import type { Product } from "../../types";

const products: Product[] = [];
const names: string[] = ["Laptop", "Coffee Mug"];
products.map(product => product.name);

type OrderStatus = "pending" | "paid" | "shipped" | "delivered" | "cancelled";
let status: OrderStatus = "paid";
status = "shipped";

interface SaleItem {
    name: string;
    price: number;
    salePrice?: number;
}

const backpack: SaleItem = { name: "Backpack", price: 45, salePrice: 36 };
const mug: SaleItem = { name: "Coffee Mug", price: 12 };

const first = names[0];

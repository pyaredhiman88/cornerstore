export interface Product {
    id: number;
    slug: string;
    name: string;
    price: number;
    image: string;
    onSale: boolean;
}

export interface CartLine {
    productId: number;
    quantity: number;
}

export interface OrderLine {
    productId: number;
    name: string;
    price: number;
    quantity: number;
}

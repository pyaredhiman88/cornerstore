import '../models/product.dart';

final products = [
  Product(
    id: 1,
    name: 'Laptop',
    priceCents: 120000,
    category: 'tech',
    image: '/images/laptop.jpg',
  ),
  Product(
    id: 2,
    name: 'Headphones',
    priceCents: 8900,
    category: 'tech',
    image: '/images/headphones.jpg',
  ),
  Product(
    id: 3,
    name: 'Backpack',
    priceCents: 4500,
    category: 'travel',
    onSale: true,
    image: '/images/backpack.jpg',
    description: 'A waterproof backpack with a padded laptop sleeve.',
    inStock: false,
  ),
  Product(
    id: 4,
    name: 'Desk Lamp',
    priceCents: 3500,
    category: 'home',
    image: '/images/lamp.jpg',
    description: 'A warm reading lamp with a weighted base.',
  ),
  Product(
    id: 5,
    name: 'Coffee Mug',
    priceCents: 1200,
    category: 'home',
    image: '/images/mug.jpg',
    description: 'A large stoneware mug that keeps coffee warm.',
  ),
  Product(
    id: 6,
    name: 'Sneakers',
    priceCents: 7000,
    category: 'travel',
    image: '/images/sneakers.jpg',
  ),
];

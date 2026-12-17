class Product {
  final int id;
  final String name;
  final int priceCents;
  final bool onSale;
  final String? image;
  final String category;
  final String? description;
  final bool inStock;
  // the picture in words, for screen readers
  final String? imageAlt;
  // the server's words for the stock, like "Only 2 left"
  final String? stockLabel;

  Product({
    required this.id,
    required this.name,
    required this.priceCents,
    this.onSale = false,
    this.image,
    required this.category,
    this.description,
    this.inStock = true,
    this.imageAlt,
    this.stockLabel,
  });

  String get priceLabel => '\$${(priceCents / 100).toStringAsFixed(2)}';

  factory Product.fromJson(Map<String, dynamic> json) => Product(
    id: json['id'] as int,
    name: json['name'] as String,
    priceCents: json['price'] as int,
    onSale: json['onSale'] as bool? ?? false,
    image: json['image'] as String?,
    category: json['category'] as String,
    description: json['description'] as String?,
    inStock: json['inStock'] as bool? ?? true,
    imageAlt: json['imageAlt'] as String?,
    stockLabel: json['stockLabel'] as String?,
  );
}

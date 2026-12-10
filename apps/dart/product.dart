class Product {
  final int id;
  final String name;
  final int priceCents;
  final bool onSale;
  final String? image;

  Product({required this.id, required this.name, required this.priceCents, this.onSale = false, this.image});

  String get priceLabel => '\$${(priceCents / 100).toStringAsFixed(2)}';

  factory Product.fromJson(Map<String, dynamic> json) => Product(
        id: json['id'] as int,
        name: json['name'] as String,
        priceCents: json['price'] as int,
        onSale: json['onSale'] as bool? ?? false,
        image: json['image'] as String?,
  );
}

void main() {
  final mug = Product(id: 5, name: 'Coffee Mug', priceCents: 1200);
  print(mug.name);
  print(mug.priceLabel);
  final json = {'id': 5, 'name': 'Coffee Mug', 'price': 1200, 'onSale': false, 'image': null};
  final fromApi = Product.fromJson(json);
  print('${fromApi.name} ${fromApi.priceLabel} ${fromApi.image}');
}

import 'product.dart';

// The products a customer keeps for later, newest first, as the server sends them.
class Wishlist {
  const Wishlist(this.items);

  final List<Product> items;

  static const empty = Wishlist([]);

  factory Wishlist.fromJson(Map<String, dynamic> json) => Wishlist([
    for (final item in json['items'] as List)
      Product.fromJson(item as Map<String, dynamic>),
  ]);

  Set<int> get ids => {for (final p in items) p.id};

  bool contains(int productId) => items.any((p) => p.id == productId);

  // saved again: it moves to the top, never twice in the list
  Wishlist withSaved(Product product) =>
      Wishlist([product, ...items.where((p) => p.id != product.id)]);

  Wishlist without(int productId) =>
      Wishlist([...items.where((p) => p.id != productId)]);
}

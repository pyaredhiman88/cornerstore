import 'product.dart';

class ProductList {
  const ProductList({
    required this.items,
    required this.page,
    required this.pages,
    this.loadingMore = false,
    this.error,
    this.savedAt,
  });

  final List<Product> items;
  final int page;
  final int pages;
  final bool loadingMore;
  final Object? error;
  // set when we couldn't refresh: the list is the phone's saved copy, from this time
  final DateTime? savedAt;

  bool get hasMore => page < pages;
}

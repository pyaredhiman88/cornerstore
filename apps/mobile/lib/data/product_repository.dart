import 'package:drift/drift.dart';

import '../models/category.dart';
import '../models/product.dart';
import '../models/product_list.dart';
import '../services/api_client.dart';
import 'local/database.dart';

class ProductRepository {
  Future<ProductList> fetchPage({
    required int page,
    String search = '',
    String category = '',
    String sort = '',
  }) async {
    final uri = Uri(
      path: '/api/v1/products',
      queryParameters: {
        'page': '$page',
        if (search.isNotEmpty) 'q': search,
        if (category.isNotEmpty) 'category': category,
        if (sort.isNotEmpty) 'sort': sort,
      },
    );
    final body = await apiClient.get('$uri');
    final items = body['items'] as List;
    return ProductList(
      items: items
          .map((json) => Product.fromJson(json as Map<String, dynamic>))
          .toList(),
      page: body['page'] as int,
      pages: body['pages'] as int,
    );
  }

  // The screen reads the saved copy, never the network: it's there at once, signal or not.
  // A stream: whenever the table changes, the screen gets the new list
  Stream<SavedList> watchSaved() {
    final query = localDb.select(localDb.savedProducts)
      ..orderBy([(p) => OrderingTerm(expression: p.position)]);
    return query.watch().map(
      (rows) => SavedList(
        items: rows.map(toProduct).toList(),
        fetchedAt: rows.isEmpty ? null : rows.first.fetchedAt,
      ),
    );
  }

  // Fills the saved copy from the server. If the call fails, it throws and the table's left alone
  Future<SavedList> refreshSaved() async {
    final list = await fetchPage(page: 1);
    final now = DateTime.now();
    await localDb.transaction(() async {
      // a full refresh replaces the set: a product the shop removed goes from the phone too
      await localDb.delete(localDb.savedProducts).go();
      await localDb.batch((batch) {
        batch.insertAll(localDb.savedProducts, [
          for (final (i, p) in list.items.indexed)
            SavedProductsCompanion.insert(
              id: Value(p.id),
              name: p.name,
              priceCents: p.priceCents,
              onSale: p.onSale,
              image: Value(p.image),
              imageAlt: Value(p.imageAlt),
              category: p.category,
              stockLabel: Value(p.stockLabel),
              position: i,
              fetchedAt: now,
            ),
        ]);
      });
    });
    return SavedList(items: list.items, fetchedAt: now);
  }

  Product toProduct(SavedProduct row) => Product(
    id: row.id,
    name: row.name,
    priceCents: row.priceCents,
    onSale: row.onSale,
    image: row.image,
    imageAlt: row.imageAlt,
    category: row.category,
    stockLabel: row.stockLabel,
    // the list sends no inStock, but its label says when it's gone
    inStock: row.stockLabel != 'Out of stock',
  );

  // a product page with no signal: the saved row, without the long description
  Future<Product?> savedProduct(int id) async {
    final query = localDb.select(localDb.savedProducts)
      ..where((p) => p.id.equals(id));
    final row = await query.getSingleOrNull();
    return row == null ? null : toProduct(row);
  }

  Future<List<Category>> fetchCategories() async {
    final body = await apiClient.get('/api/v1/categories') as List;
    return body
        .map((json) => Category.fromJson(json as Map<String, dynamic>))
        .toList();
  }

  Future<Product?> fetchProduct(int id) async {
    final body = await apiClient.get('/api/v1/products/$id');
    return Product.fromJson(body as Map<String, dynamic>);
  }

  // a link from the website names a product by its slug: null if there's no such product
  Future<Product?> fetchBySlug(String slug) async {
    try {
      final body = await apiClient.get('/api/v1/products/slug/$slug');
      return Product.fromJson(body as Map<String, dynamic>);
    } on ApiException catch (e) {
      if (e.status == 404) return null;
      rethrow;
    }
  }
}

class SavedList {
  const SavedList({required this.items, this.fetchedAt});

  final List<Product> items;
  final DateTime? fetchedAt;
}

final productRepository = ProductRepository();

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/product_repository.dart';
import '../models/category.dart';
import '../models/product.dart';
import '../models/product_list.dart';

class ProductFilters {
  const ProductFilters({this.search = '', this.category = '', this.sort = ''});

  final String search;
  final String category;
  final String sort;

  // no search, no category, the shop's own order: the shop window
  bool get isEmpty => search.isEmpty && category.isEmpty && sort.isEmpty;

  ProductFilters copyWith({String? search, String? category, String? sort}) {
    return ProductFilters(
      search: search ?? this.search,
      category: category ?? this.category,
      sort: sort ?? this.sort,
    );
  }
}

class FiltersNotifier extends Notifier<ProductFilters> {
  @override
  ProductFilters build() => const ProductFilters();

  void setSearch(String search) {
    state = state.copyWith(search: search);
  }

  void setCategory(String category) {
    state = state.copyWith(category: category);
  }

  void setSort(String sort) {
    state = state.copyWith(sort: sort);
  }

  void clear() {
    state = ProductFilters(sort: state.sort);
  }
}

final filtersProvider = NotifierProvider(FiltersNotifier.new);

class ProductsNotifier extends AsyncNotifier<ProductList> {
  SavedList? saved;
  bool offline = false;

  @override
  Future<ProductList> build() {
    final filters = ref.watch(filtersProvider);
    // a search or a category still asks the server; the shop window's kept on the phone
    if (!filters.isEmpty) return fetch(1);
    return local();
  }

  // Local first: show what we have, then fetch what's new
  Future<ProductList> local() async {
    // the saved copy first: it's on the phone, so it's there at once
    saved = await productRepository.watchSaved().first;
    // and from then on, whenever the table changes, the screen gets the new list
    final rows = productRepository.watchSaved().skip(1).listen((list) {
      saved = list;
      if (list.items.isNotEmpty && state.value?.page == 1) {
        state = AsyncData(window());
      }
    });
    ref.onDispose(rows.cancel);
    // a hint, not a promise: wifi with no internet still fails, and the refresh handles that
    final network = Connectivity().onConnectivityChanged.listen((results) {
      if (offline && !results.contains(ConnectivityResult.none)) {
        refresh();
        // the category chips couldn't load either: ask again
        ref.invalidate(categoriesProvider);
      }
    });
    ref.onDispose(network.cancel);
    if (saved!.items.isEmpty) {
      // the very first start, nothing saved yet: this once, wait for the server
      saved = await productRepository.refreshSaved();
    } else {
      refresh();
    }
    return window();
  }

  // the saved first page; with no signal, it says how old it is
  ProductList window() => ProductList(
    items: saved!.items,
    page: 1,
    pages: 2,
    savedAt: offline ? saved!.fetchedAt : null,
  );

  // fetch what's new: the table changes, and the stream redraws the screen.
  // With no signal, the table's left alone, and the bar says how old it is
  Future<void> refresh() async {
    try {
      await productRepository.refreshSaved();
      offline = false;
    } catch (error) {
      offline = true;
    }
    if (saved?.items.isNotEmpty == true && state.value?.page == 1) {
      state = AsyncData(window());
    }
  }

  Future<void> loadMore() async {
    final list = state.value;
    if (list == null || state.isLoading) return;
    if (list.loadingMore || !list.hasMore) return;
    final filters = ref.read(filtersProvider);
    state = AsyncData(
      ProductList(
        items: list.items,
        page: list.page,
        pages: list.pages,
        loadingMore: true,
        savedAt: list.savedAt,
      ),
    );
    try {
      final next = await fetch(list.page + 1);
      if (ref.read(filtersProvider) != filters) return;
      state = AsyncData(
        ProductList(
          items: [...list.items, ...next.items],
          page: next.page,
          pages: next.pages,
        ),
      );
    } catch (error) {
      if (ref.read(filtersProvider) != filters) return;
      state = AsyncData(
        ProductList(
          items: list.items,
          page: list.page,
          pages: list.pages,
          error: error,
          savedAt: list.savedAt,
        ),
      );
    }
  }

  Future<ProductList> fetch(int page) {
    final filters = ref.read(filtersProvider);
    return productRepository.fetchPage(
      page: page,
      search: filters.search,
      category: filters.category,
      sort: filters.sort,
    );
  }
}

final productsProvider = AsyncNotifierProvider(ProductsNotifier.new);

final productProvider = FutureProvider.family<Product?, int>((ref, id) async {
  try {
    return await productRepository.fetchProduct(id);
  } catch (error) {
    // no signal: the saved row, if this product's in the shop window
    final saved = await productRepository.savedProduct(id);
    if (saved == null) rethrow;
    return saved;
  }
});

// a link names a product by its slug: its id, or null when it isn't ours
final productIdBySlugProvider = FutureProvider.family<int?, String>((
  ref,
  slug,
) async {
  // a link is input from a stranger: only the characters a slug can have
  if (!RegExp(r'^[a-z0-9-]{1,100}$').hasMatch(slug)) return null;
  final product = await productRepository.fetchBySlug(slug);
  return product?.id;
});

final categoriesProvider = FutureProvider<List<Category>>((ref) {
  return productRepository.fetchCategories();
});

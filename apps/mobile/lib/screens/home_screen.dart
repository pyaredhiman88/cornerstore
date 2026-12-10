import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../models/category.dart';
import '../models/product_list.dart';
import '../providers/cart_provider.dart';
import '../providers/products_provider.dart';
import '../theme/theme.dart';
import '../widgets/product_card.dart';
import '../widgets/product_grid_skeleton.dart';
import '../widgets/offline_bar.dart';
import '../widgets/state_views.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  Timer? debounce;
  final scroll = ScrollController();
  final searchController = TextEditingController();

  @override
  void initState() {
    super.initState();
    scroll.addListener(() {
      if (scroll.position.extentAfter < 600) {
        ref.read(productsProvider.notifier).loadMore();
      }
    });
  }

  void clearFilters() {
    searchController.clear();
    ref.read(filtersProvider.notifier).clear();
  }

  void onSearch(String text) {
    debounce?.cancel();
    debounce = Timer(Duration(milliseconds: 300), () {
      ref.read(filtersProvider.notifier).setSearch(text);
    });
  }

  @override
  void dispose() {
    debounce?.cancel();
    scroll.dispose();
    searchController.dispose();
    super.dispose();
  }

  Widget? footer(ProductList? list) {
    if (list == null) return null;
    if (list.loadingMore) {
      return Padding(
        padding: EdgeInsets.all(space4),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [CircularProgressIndicator()],
        ),
      );
    }
    if (list.error != null) {
      return Padding(
        padding: EdgeInsets.all(space2),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text("Couldn't load more."),
            TextButton(
              onPressed: () => ref.read(productsProvider.notifier).loadMore(),
              child: Text('Retry'),
            ),
          ],
        ),
      );
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final filters = ref.watch(filtersProvider);
    final categories = {
      'All': '',
      for (final c in ref.watch(categoriesProvider).value ?? <Category>[])
        c.name: c.slug,
    };
    final asyncProducts = ref.watch(productsProvider);
    final count = ref.watch(cartCountProvider);
    return Scaffold(
      appBar: AppBar(
        title: Text('Cornerstore'),
        actions: [
          PopupMenuButton<String>(
            tooltip: 'Sort',
            icon: Icon(Icons.sort),
            onSelected: (sort) =>
                ref.read(filtersProvider.notifier).setSort(sort),
            itemBuilder: (context) => [
              PopupMenuItem(value: '', child: Text('Featured')),
              PopupMenuItem(value: 'price', child: Text('Lowest price')),
              PopupMenuItem(value: '-price', child: Text('Highest price')),
              PopupMenuItem(value: 'name', child: Text('Name')),
            ],
          ),
          IconButton(
            onPressed: () => context.go('/cart'),
            tooltip: count == 1 ? 'Cart, 1 item' : 'Cart, $count items',
            icon: Icon(Icons.shopping_cart_outlined),
          ),
        ],
      ),
      bottomNavigationBar: footer(asyncProducts.value),
      body: Column(
        children: [
          if (asyncProducts.value?.savedAt case final savedAt?)
            OfflineBar(savedAt: savedAt),
          Padding(
            padding: EdgeInsets.fromLTRB(space4, space4, space4, 0),
            child: TextField(
              controller: searchController,
              decoration: InputDecoration(
                hintText: 'Search products',
                prefixIcon: Icon(Icons.search),
              ),
              textInputAction: TextInputAction.search,
              onChanged: onSearch,
            ),
          ),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: EdgeInsets.all(space4),
            child: Row(
              children: [
                for (final c in categories.entries)
                  Padding(
                    padding: EdgeInsets.only(right: space2),
                    child: ChoiceChip(
                      label: Text(c.key),
                      selected: filters.category == c.value,
                      onSelected: (_) => ref
                          .read(filtersProvider.notifier)
                          .setCategory(c.value),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            // the first load draws the grid in grey; a refresh keeps the products on screen
            child: asyncView(
              asyncProducts,
              loading: ProductGridSkeleton(),
              // if the first load failed, the category chips failed with it
              retry: () {
                ref.invalidate(categoriesProvider);
                ref.invalidate(productsProvider);
              },
              data: (list) {
                if (list.items.isEmpty) {
                  return EmptyView(
                    icon: Icons.search_off,
                    message: filters.search.isEmpty
                        ? 'No products here yet.'
                        : 'Nothing matches "${filters.search}".',
                    action: 'Clear filters',
                    onAction: clearFilters,
                  );
                }
                // pull down: the shop window refreshes its saved copy; a search asks again
                return RefreshIndicator(
                  onRefresh: () => filters.isEmpty
                      ? ref.read(productsProvider.notifier).refresh()
                      : ref.refresh(productsProvider.future),
                  child: GridView.builder(
                    controller: scroll,
                    keyboardDismissBehavior:
                        ScrollViewKeyboardDismissBehavior.onDrag,
                    padding: EdgeInsets.all(space4),
                    gridDelegate: productGrid(context),
                    itemCount: list.items.length,
                    itemBuilder: (context, i) => ProductCard(
                      product: list.items[i],
                      onTap: () => context.push('/product/${list.items[i].id}'),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

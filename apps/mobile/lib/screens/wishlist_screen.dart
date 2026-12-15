import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../models/product.dart';
import '../providers/wishlist_provider.dart';
import '../theme/theme.dart';
import '../widgets/product_card.dart';
import '../widgets/product_grid_skeleton.dart';
import '../widgets/state_views.dart';
import '../widgets/wishlist_button.dart';

// Everything the customer saved, in one place, newest first
class WishlistScreen extends ConsumerWidget {
  const WishlistScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      appBar: AppBar(title: Text('Saved for later')),
      body: asyncView(
        ref.watch(wishlistProvider),
        loading: ProductGridSkeleton(),
        retry: () => ref.invalidate(wishlistProvider),
        data: (list) {
          if (list.items.isEmpty) {
            return EmptyView(
              icon: Icons.favorite_border,
              message: 'Nothing saved yet. Tap the heart on a product to keep it for later.',
              action: 'Back to the shop',
              onAction: () => context.go('/'),
            );
          }
          return RefreshIndicator(
            onRefresh: () => ref.refresh(wishlistProvider.future),
            child: GridView.builder(
              physics: AlwaysScrollableScrollPhysics(),
              padding: EdgeInsets.all(space4),
              gridDelegate: productGrid(context),
              itemCount: list.items.length,
              itemBuilder: (context, i) => _SavedProduct(
                key: ValueKey(list.items[i].id),
                product: list.items[i],
              ),
            ),
          );
        },
      ),
    );
  }
}

// the shop's card, with the heart over its corner to take it off the list
class _SavedProduct extends StatelessWidget {
  const _SavedProduct({super.key, required this.product});

  final Product product;

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        Positioned.fill(
          child: ProductCard(
            product: product,
            // stays in this tab: back comes here, not to the shop
            onTap: () =>
                context.push('/account/wishlist/product/${product.id}'),
          ),
        ),
        Positioned(
          top: space2,
          right: space2,
          child: Row(
            children: [
              // saved days ago: it may have sold out since
              if (!product.inStock)
                Container(
                  padding: EdgeInsets.symmetric(
                    horizontal: space2,
                    vertical: space1,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(product.stockLabel ?? 'Out of stock'),
                ),
              SizedBox(width: space1),
              Material(
                color: Colors.white,
                shape: CircleBorder(),
                child: WishlistButton(product: product),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

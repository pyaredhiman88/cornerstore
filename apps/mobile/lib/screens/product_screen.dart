import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../models/product.dart';
import '../providers/auth_provider.dart';
import '../providers/cart_provider.dart';
import '../providers/products_provider.dart';
import '../services/api_client.dart';
import '../theme/theme.dart';
import '../widgets/back_in_stock_button.dart';
import '../widgets/state_views.dart';
import '../widgets/wishlist_button.dart';
import 'cart_screen.dart';

class ProductScreen extends ConsumerWidget {
  const ProductScreen({super.key, required this.id});

  final int? id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncProduct = ref.watch(productProvider(id ?? 0));
    return asyncProduct.when(
      loading: () => Scaffold(appBar: AppBar(), body: LoadingView()),
      error: (error, stack) => Scaffold(
        appBar: AppBar(),
        body: ErrorView(
          error: error,
          onRetry: () => ref.invalidate(productProvider(id ?? 0)),
        ),
      ),
      data: (product) {
        if (product == null) {
          return Scaffold(
            appBar: AppBar(),
            body: Center(
              child: TextButton(
                onPressed: () => context.go('/'),
                child: Text('Product not found. Back to the shop'),
              ),
            ),
          );
        }
        return Scaffold(
          appBar: AppBar(
            title: Text(product.name),
            actions: [WishlistButton(product: product)],
          ),
          bottomNavigationBar: SafeArea(
            child: Padding(
              padding: EdgeInsets.all(space4),
              child: product.inStock
                  ? FilledButton(
                      onPressed: () => addToCart(context, ref, product),
                      child: Text('Add to cart'),
                    )
                  // sold out: the customer can ask to hear when it's back
                  : BackInStockButton(product: product),
            ),
          ),
          // a wide screen, like a tablet: the picture and the details side by side
          body: LayoutBuilder(
            builder: (context, box) {
              final picture = AspectRatio(
                aspectRatio: 1,
                child: CachedNetworkImage(
                  imageUrl: '${ApiClient.imagesUrl}${product.image}',
                  fit: BoxFit.cover,
                ),
              );
              final details = Padding(
                padding: EdgeInsets.all(space4),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      product.name,
                      style: Theme.of(context).textTheme.headlineSmall,
                    ),
                    Text(
                      product.priceLabel,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    SizedBox(height: space2),
                    Row(
                      children: [
                        Icon(
                          product.inStock
                              ? Icons.check_circle_outline
                              : Icons.remove_circle_outline,
                          color: product.inStock ? brand : muted,
                        ),
                        SizedBox(width: space2),
                        Text(product.inStock ? 'In stock' : 'Out of stock'),
                      ],
                    ),
                    if (product.description != null) ...[
                      SizedBox(height: space4),
                      Text(product.description!),
                    ],
                    SizedBox(height: space4),
                    OutlinedButton.icon(
                      onPressed: () =>
                          context.push('/product/${product.id}/review'),
                      icon: Icon(Icons.rate_review_outlined),
                      label: Text('Write a review'),
                    ),
                  ],
                ),
              );
              if (box.maxWidth >= 600) {
                return Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(child: picture),
                    Expanded(child: SingleChildScrollView(child: details)),
                  ],
                );
              }
              return SingleChildScrollView(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [picture, details],
                ),
              );
            },
          ),
        );
      },
    );
  }
}

// signed out: sign in first, then back here. Signed in: one more than the cart holds now.
Future<void> addToCart(
  BuildContext context,
  WidgetRef ref,
  Product product,
) async {
  final productId = product.id;
  if (ref.read(authProvider).value == null) {
    context.push('/login?from=/product/$productId');
    return;
  }
  final quantity = ref.read(cartProvider).value?.quantityOf(productId) ?? 0;
  final messenger = ScaffoldMessenger.of(context);
  final added = await tryChange(
    context,
    () => ref
        .read(cartProvider.notifier)
        .setQuantity(
          productId,
          quantity + 1,
          name: product.name,
          price: product.priceCents,
        ),
  );
  // seen on screen, and read out by TalkBack
  if (added) {
    messenger.showSnackBar(
      SnackBar(content: Text('${product.name} added to cart')),
    );
  }
}

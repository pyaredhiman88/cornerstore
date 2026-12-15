import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../providers/products_provider.dart';
import '../widgets/state_views.dart';
import 'product_screen.dart';

// https://cornerstore.example/products/<slug>: the website's address for a product
class ProductLinkScreen extends ConsumerWidget {
  const ProductLinkScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return ref
        .watch(productIdBySlugProvider(slug))
        .when(
          loading: () => Scaffold(appBar: AppBar(), body: LoadingView()),
          error: (error, stack) => Scaffold(
            appBar: AppBar(),
            body: ErrorView(
              error: error,
              onRetry: () => ref.invalidate(productIdBySlugProvider(slug)),
            ),
          ),
          data: (id) => id == null ? NotFoundScreen() : ProductScreen(id: id),
        );
  }
}

// a link to something we don't have
class NotFoundScreen extends StatelessWidget {
  const NotFoundScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(),
      body: Center(
        child: TextButton(
          onPressed: () => context.go('/'),
          child: Text('We couldn\'t find that. Back to the shop'),
        ),
      ),
    );
  }
}

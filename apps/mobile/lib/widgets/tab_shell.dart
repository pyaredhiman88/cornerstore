import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../providers/cart_provider.dart';
import '../providers/orders_provider.dart';

class TabShell extends ConsumerWidget {
  const TabShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final count = ref.watch(cartCountProvider);
    // the server turned a cart change down while syncing: say so, once, on any tab
    ref.listen(cartNoticeProvider, (_, message) {
      if (message == null) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));
      ref.read(cartNoticeProvider.notifier).say(null);
    });
    return Scaffold(
      body: shell,
      bottomNavigationBar: NavigationBar(
        selectedIndex: shell.currentIndex,
        // the Cart tab always opens on the cart, never on an old checkout
        onDestinationSelected: (i) {
          // show the orders we have at once, and refresh them quietly behind
          if (i == 2) ref.invalidate(ordersProvider);
          shell.goBranch(i, initialLocation: i == 1);
        },
        destinations: [
          NavigationDestination(
            icon: Icon(Icons.storefront_outlined),
            label: 'Home',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: count > 0,
              label: Text('$count'),
              child: Icon(Icons.shopping_cart_outlined),
            ),
            label: 'Cart',
          ),
          NavigationDestination(
            icon: Icon(Icons.receipt_long_outlined),
            label: 'Orders',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline),
            label: 'Account',
          ),
        ],
      ),
    );
  }
}

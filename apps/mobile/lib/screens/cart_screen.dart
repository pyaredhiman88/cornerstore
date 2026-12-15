import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../models/cart.dart';
import '../providers/cart_provider.dart';
import '../services/api_client.dart';
import '../theme/theme.dart';
import '../widgets/state_views.dart';

class CartScreen extends ConsumerWidget {
  const CartScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final waiting = (ref.watch(waitingProvider).value ?? 0) > 0;
    return Scaffold(
      appBar: AppBar(title: Text('Cart')),
      body: ref
          .watch(cartProvider)
          .when(
            loading: () => LoadingView(),
            error: (error, _) => ErrorView(
              error: error,
              onRetry: () => ref.invalidate(cartProvider),
            ),
            data: (cart) => cart.items.isEmpty
                ? EmptyView(
                    icon: Icons.shopping_cart_outlined,
                    message: 'Your cart is empty.',
                    action: 'Browse the shop',
                    onAction: () => context.go('/'),
                  )
                : Column(
                    children: [
                      Expanded(
                        child: RefreshIndicator(
                          onRefresh: () => ref.refresh(cartProvider.future),
                          child: ListView(
                            children: [
                              for (final line in cart.items)
                                CartRow(line: line),
                            ],
                          ),
                        ),
                      ),
                      // changes still in the outbox: the customer always knows which state the cart's in
                      if (waiting) SavedLine(),
                      Totals(cart: cart, waiting: waiting),
                    ],
                  ),
          ),
    );
  }
}

// a failed change: the cart is already back as it was; say why
Future<bool> tryChange(
  BuildContext context,
  Future<void> Function() change,
) async {
  final messenger = ScaffoldMessenger.of(context);
  try {
    await change();
    return true;
  } on ApiException catch (e) {
    messenger.showSnackBar(SnackBar(content: Text(e.message)));
    return false;
  }
}

class CartRow extends ConsumerWidget {
  const CartRow({super.key, required this.line});

  final CartLine line;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final cart = ref.read(cartProvider.notifier);
    void setTo(int quantity) =>
        tryChange(context, () => cart.setQuantity(line.productId, quantity));
    Future<void> remove() async {
      final messenger = ScaffoldMessenger.of(context);
      if (!await tryChange(context, () => cart.remove(line.productId))) return;
      messenger.showSnackBar(
        SnackBar(
          content: Text('${line.name} removed'),
          action: SnackBarAction(
            label: 'Undo',
            onPressed: () => setTo(line.quantity),
          ),
        ),
      );
    }

    return Dismissible(
      key: ValueKey(line.productId),
      direction: DismissDirection.endToStart,
      onDismissed: (_) => remove(),
      child: ListTile(
        title: Text(line.name),
        subtitle: Text('${money(line.price)} each · ${money(line.lineTotal)}'),
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            IconButton(
              tooltip: 'One less ${line.name}',
              onPressed: line.quantity > 1
                  ? () => setTo(line.quantity - 1)
                  : null,
              icon: Icon(Icons.remove),
            ),
            Text('${line.quantity}'),
            IconButton(
              tooltip: 'One more ${line.name}',
              onPressed: () => setTo(line.quantity + 1),
              icon: Icon(Icons.add),
            ),
            IconButton(
              tooltip: 'Remove ${line.name}',
              onPressed: remove,
              icon: Icon(Icons.delete_outline),
            ),
          ],
        ),
      ),
    );
  }
}

class SavedLine extends StatelessWidget {
  const SavedLine({super.key});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.symmetric(horizontal: space4, vertical: space2),
      child: Row(
        children: [
          Icon(Icons.cloud_upload_outlined, size: 18, color: muted),
          SizedBox(width: space2),
          Expanded(
            child: Text(
              "Saved on this phone. It'll sync when you're online.",
              style: TextStyle(color: muted),
            ),
          ),
        ],
      ),
    );
  }
}

class Totals extends StatelessWidget {
  const Totals({super.key, required this.cart, this.waiting = false});

  final Cart cart;
  // never optimistic about money: no checkout until the server has the cart
  final bool waiting;

  @override
  Widget build(BuildContext context) {
    Widget row(String label, String value) => Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [Text(label), Text(value)],
    );
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.all(space4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            row('Subtotal', money(cart.subtotal)),
            row('Shipping', cart.shipping == 0 ? 'Free' : money(cart.shipping)),
            row('Total', money(cart.total)),
            SizedBox(height: space2),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: waiting ? null : () => context.go('/cart/checkout'),
                child: Text(
                  waiting ? "Check out once you're online" : 'Checkout',
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

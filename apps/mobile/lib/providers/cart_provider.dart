import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/alert_outbox.dart';
import '../data/cart_outbox.dart';
import '../models/cart.dart';
import '../services/api_client.dart';
import 'auth_provider.dart';

class CartNotifier extends AsyncNotifier<Cart> {
  @override
  Future<Cart> build() async {
    final user = ref.watch(authProvider).value;
    if (user == null) return Cart.empty;
    // the signal's back: send what's waiting
    final network = Connectivity().onConnectivityChanged.listen((results) {
      if (!results.contains(ConnectivityResult.none)) {
        sync();
        // and any "tell me when it's back" tapped with no signal
        alertsOutbox.send();
      }
    });
    ref.onDispose(network.cancel);
    // anything left from last time goes first, then the server's cart
    await sendOutbox();
    final body = await apiClient.get('/api/v1/cart');
    return Cart.fromJson(body as Map<String, dynamic>);
  }

  bool syncing = false;

  // Sends the outbox, then takes the server's cart: both ends agree, and its prices are the real ones
  Future<void> sync() async {
    if (syncing) return;
    syncing = true;
    try {
      if (!await sendOutbox()) return;
      final body = await apiClient.get('/api/v1/cart');
      state = AsyncData(Cart.fromJson(body as Map<String, dynamic>));
    } on ApiException {
      // no signal for the cart either: keep what's on screen
    } finally {
      syncing = false;
    }
  }

  // Oldest first; a row's crossed off once the server has it. Each row sets a quantity, so sending one
  // twice does no harm. Returns false when it had to stop: no signal (or not signed in), try again later
  Future<bool> sendOutbox() async {
    for (final row in await outbox.oldestFirst()) {
      try {
        final path = '/api/v1/cart/items/${row.productId}';
        if (row.quantity == 0) {
          await apiClient.delete(path);
        } else {
          await apiClient.put(path, {'quantity': row.quantity});
        }
      } on ApiException catch (e) {
        final status = e.status;
        if (status == null || status == 401 || status >= 500) return false;
        // the server said no, like sold out: say so plainly, once. The server's cart comes next
        ref
            .read(cartNoticeProvider.notifier)
            .say("${e.message}. We've taken it out of your cart.");
      }
      await outbox.done(row.id);
    }
    return true;
  }

  Future<void> setQuantity(
    int productId,
    int quantity, {
    String? name,
    int? price,
  }) => _change(productId, quantity, (cart) {
    if (cart.quantityOf(productId) > 0 || name == null || price == null) {
      return cart.withQuantity(productId, quantity);
    }
    return cart.withLine(
      CartLine(
        productId: productId,
        name: name,
        price: price,
        quantity: quantity,
        lineTotal: price * quantity,
      ),
    );
  });

  Future<void> remove(int productId) =>
      _change(productId, 0, (cart) => cart.without(productId));

  // On screen at once, and written in the outbox. Then the sync tries to send it
  Future<void> _change(
    int productId,
    int quantity,
    Cart Function(Cart cart) change,
  ) async {
    state = AsyncData(change(state.value ?? Cart.empty));
    await outbox.add(productId, quantity);
    sync();
  }
}

// a change the server turned down while syncing: shown once, then cleared
class CartNotice extends Notifier<String?> {
  @override
  String? build() => null;

  void say(String? message) => state = message;
}

final cartNoticeProvider = NotifierProvider(CartNotice.new);

final cartProvider = AsyncNotifierProvider(CartNotifier.new);

final cartCountProvider = Provider<int>((ref) {
  return ref.watch(cartProvider).value?.count ?? 0;
});

// changes still in the outbox
final waitingProvider = StreamProvider<int>((ref) => outbox.watchWaiting());

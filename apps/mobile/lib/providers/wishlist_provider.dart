import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/product.dart';
import '../models/wishlist.dart';
import '../services/api_client.dart';
import 'auth_provider.dart';

// what the customer last asked for one product: saved, or not
class _Wish {
  const _Wish(this.product, this.saved);

  final Product product;
  final bool saved;
}

// The signed-in customer's saved products.
//
// A tap shows at once. Taps can come faster than the server answers, so:
// - one request at a time, in the order of the taps, so the answers can't cross
// - per product only the last tap counts: ten quick taps send one or two requests
// - every answer is the whole list; the screen shows it with the taps still waiting on top
// - a failure puts back only that product, as the server has it
class WishlistNotifier extends AsyncNotifier<Wishlist> {
  Wishlist _server = Wishlist.empty;
  bool _loaded = false; // _server is the whole list, from the server
  bool _ready = false; // the first load has finished, well or not
  AsyncError<Wishlist>? _loadError;
  bool _sending = false;
  final _wanted = <int, _Wish>{}; // in tap order
  final _waiting = <int, Completer<bool>>{}; // the last tap for each product

  @override
  Future<Wishlist> build() async {
    // signed out, or a refresh: this notifier is done. Nobody waits on it any more.
    ref.onDispose(() {
      for (final waiter in _waiting.values) {
        waiter.complete(false);
      }
      _waiting.clear();
    });
    final user = ref.watch(authProvider).value;
    if (user == null) {
      _loaded = _ready = true;
      return Wishlist.empty;
    }
    try {
      final body = await apiClient.get('/api/v1/wishlist');
      _server = Wishlist.fromJson(body as Map<String, dynamic>);
      _loaded = true;
      return _shown();
    } catch (error, stack) {
      _loadError = AsyncError(error, stack);
      rethrow;
    } finally {
      _ready = true;
      // taps made while it loaded go out now, after build has set the state
      if (_wanted.isNotEmpty) {
        scheduleMicrotask(() {
          if (ref.mounted) _send();
        });
      }
    }
  }

  // true once this tap is what the server has; false when a later tap, or signing out, replaced it
  Future<bool> save(Product product) => _want(product, true);

  Future<bool> remove(Product product) => _want(product, false);

  Future<bool> toggle(Product product) =>
      _want(product, !(state.value?.contains(product.id) ?? false));

  Future<bool> _want(Product product, bool saved) {
    final id = product.id;
    _waiting.remove(id)?.complete(false);
    final waiter = Completer<bool>();
    _waiting[id] = waiter;
    _wanted[id] = _Wish(product, saved);
    state = AsyncData(_shown());
    if (_ready && !_sending) _send();
    return waiter.future;
  }

  // the server's list with the taps still on their way; before it has loaded, what's on screen
  Wishlist _shown() {
    var list = _loaded ? _server : (state.value ?? Wishlist.empty);
    for (final wish in _wanted.values) {
      list = wish.saved
          ? list.withSaved(wish.product)
          : list.without(wish.product.id);
    }
    return list;
  }

  Future<void> _send() async {
    if (_sending) return;
    _sending = true;
    while (_wanted.isNotEmpty) {
      final id = _wanted.keys.first;
      final wish = _wanted[id]!;
      // saved, unsaved, saved again before the first answer: the server has it already
      if (_loaded && _server.contains(id) == wish.saved) {
        _settle(id, wish);
        continue;
      }
      final path = '/api/v1/wishlist/items/$id';
      try {
        final body = wish.saved
            ? await apiClient.put(path, {})
            : await apiClient.delete(path);
        if (!ref.mounted) return;
        _server = Wishlist.fromJson(body as Map<String, dynamic>);
        _loaded = true;
        _settle(id, wish);
        state = AsyncData(_shown());
      } catch (error, stack) {
        if (!ref.mounted) return;
        // this product goes back to how the server has it; the last tap hears why
        _wanted.remove(id);
        _waiting.remove(id)?.completeError(error, stack);
        // the list never loaded: back to the error, rather than a list of nothing
        state = _loaded
            ? AsyncData(_shown())
            : (_loadError ?? AsyncData(_shown()));
      }
    }
    _sending = false;
  }

  // done with this product, unless it was tapped again meanwhile: the loop sends that next
  void _settle(int id, _Wish wish) {
    if (!identical(_wanted[id], wish)) return;
    _wanted.remove(id);
    _waiting.remove(id)?.complete(true);
  }
}

final wishlistProvider = AsyncNotifierProvider(WishlistNotifier.new);

// one product's heart redraws only when that product changes
final isSavedProvider = Provider.family<bool, int>((ref, productId) {
  return ref.watch(
    wishlistProvider.select((list) => list.value?.contains(productId) ?? false),
  );
});

final wishlistCountProvider = Provider<int>((ref) {
  return ref.watch(
    wishlistProvider.select((list) => list.value?.items.length ?? 0),
  );
});

// words for a failed change: the server's, or ours
String wishlistError(Object error) => switch (error) {
  ApiException(:final message) => message,
  _ => 'Something went wrong. Please try again.',
};

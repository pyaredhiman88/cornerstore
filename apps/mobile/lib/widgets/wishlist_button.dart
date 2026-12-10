import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../models/product.dart';
import '../providers/auth_provider.dart';
import '../providers/wishlist_provider.dart';
import '../theme/theme.dart';

// The heart: keep a product for later. Read out as a toggle, on when saved.
class WishlistButton extends ConsumerWidget {
  const WishlistButton({super.key, required this.product});

  final Product product;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final saved = ref.watch(isSavedProvider(product.id));
    final list = ref.watch(wishlistProvider);
    final signedIn = ref.watch(authProvider).value != null;
    // the first load: not yet known if it's saved, so don't guess
    final waiting = signedIn && list.isLoading && !list.hasValue;
    return IconButton(
      isSelected: saved,
      icon: Icon(Icons.favorite_border),
      selectedIcon: Icon(Icons.favorite, color: brand),
      tooltip: 'Save for later',
      onPressed: waiting ? null : () => _tap(context, ref),
    );
  }

  Future<void> _tap(BuildContext context, WidgetRef ref) async {
    // signed out: sign in first, then back to this page
    if (ref.read(authProvider).value == null) {
      context.push('/login?from=${GoRouterState.of(context).uri.path}');
      return;
    }
    // taken now: removing from the saved list takes this button off the screen with its card
    final container = ProviderScope.containerOf(context, listen: false);
    final messenger = ScaffoldMessenger.of(context);
    final saving = !ref.read(isSavedProvider(product.id));
    void say(String text, {SnackBarAction? action}) => messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text), action: action));

    try {
      final notifier = container.read(wishlistProvider.notifier);
      // false: a later tap took over, and that one speaks
      if (!await (saving ? notifier.save(product) : notifier.remove(product))) {
        return;
      }
    } catch (error) {
      say(wishlistError(error));
      return;
    }
    // seen on screen, and read out by TalkBack
    if (saving) {
      say('${product.name} saved for later');
      return;
    }
    say(
      '${product.name} removed from saved',
      action: SnackBarAction(
        label: 'Undo',
        onPressed: () async {
          try {
            await container.read(wishlistProvider.notifier).save(product);
          } catch (error) {
            say(wishlistError(error));
          }
        },
      ),
    );
  }
}

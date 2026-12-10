import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../providers/cart_provider.dart';
import '../services/api_client.dart';

// The exercise's solution (15.29): one request, the server fills the cart at today's prices. A spinner while it works, and it can't be
// tapped twice. Then the cart, and a sentence saying exactly what happened.
class ReorderButton extends ConsumerStatefulWidget {
  const ReorderButton({super.key, required this.orderId});

  final int orderId;

  @override
  ConsumerState<ReorderButton> createState() => _ReorderButtonState();
}

class _ReorderButtonState extends ConsumerState<ReorderButton> {
  bool busy = false;

  Future<void> reorder() async {
    setState(() => busy = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final body = await apiClient.post(
        '/api/v1/orders/${widget.orderId}/reorder',
        {},
      );
      ref.invalidate(cartProvider);
      messenger.showSnackBar(SnackBar(content: Text(summary(body))));
      if (mounted) context.go('/cart');
    } on ApiException catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(e.message)));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  // "2 items added. Sneakers: out of stock."
  String summary(dynamic body) {
    final added = (body['added'] as List).length;
    final skipped = body['skipped'] as List;
    return [
      added == 0
          ? 'Nothing added'
          : '$added ${added == 1 ? 'item' : 'items'} added',
      for (final s in skipped) '${s['name']}: ${s['reason']}',
    ].join('. ');
  }

  @override
  Widget build(BuildContext context) {
    return FilledButton.icon(
      onPressed: busy ? null : reorder,
      icon: busy
          ? SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          : Icon(Icons.replay),
      label: Text('Order again'),
    );
  }
}

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models/cart.dart';
import '../models/order.dart';
import '../providers/orders_provider.dart';
import '../services/api_client.dart';
import '../theme/theme.dart';
import '../widgets/state_views.dart';
import '../widgets/reorder_button.dart';
import '../widgets/status_badge.dart';

// One order, from its own stored copies: the names, prices and address as they were
class OrderScreen extends ConsumerWidget {
  const OrderScreen({super.key, required this.id});

  final int id;

  Future<void> _pay(BuildContext context) async {
    try {
      final pay = await apiClient.post('/api/v1/orders/$id/pay', {});
      await launchUrl(
        Uri.parse(pay['url'] as String),
        mode: LaunchMode.inAppBrowserView,
      );
      if (context.mounted) context.go('/orders/$id/confirmation');
    } on ApiException catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  Future<void> _cancel(BuildContext context, WidgetRef ref) async {
    final sure = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Cancel order $id?'),
        content: Text('The items go back on sale. This can’t be undone.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text('Keep order'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: Theme.of(context).colorScheme.error,
            ),
            onPressed: () => Navigator.pop(context, true),
            child: Text('Cancel order'),
          ),
        ],
      ),
    );
    if (sure != true) return;
    try {
      await apiClient.post('/api/v1/orders/$id/cancel', {});
      ref.invalidate(orderProvider(id));
      ref.invalidate(ordersProvider);
    } on ApiException catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final order = ref.watch(orderProvider(id));
    return Scaffold(
      appBar: AppBar(title: Text('Order $id')),
      body: switch (order) {
        AsyncData(value: final order) => ListView(
          padding: EdgeInsets.all(space4),
          children: [
            Row(
              children: [
                StatusBadge(status: order.status),
                SizedBox(width: space3),
                Text(DateFormat.yMMMd().format(order.createdAt)),
              ],
            ),
            SizedBox(height: space4),
            for (final line in order.lines)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text('${line.quantity} × ${line.name}'),
                trailing: Text(money(line.lineTotal)),
                // today's product page; if it was taken off sale, that page says not found
                onTap: () => context.go('/product/${line.productId}'),
              ),
            Divider(),
            _total('Subtotal', money(order.subtotal)),
            _total(
              'Shipping',
              order.shipping == 0 ? 'Free' : money(order.shipping),
            ),
            _total('Total', money(order.total)),
            if (order.shipTo != null) ...[
              SizedBox(height: space4),
              Text(
                'Delivered to',
                style: Theme.of(context).textTheme.titleSmall,
              ),
              Text(order.shipTo!),
            ],
            // the exercise's solution (15.29): only an order that's finished can be repeated
            if (order.status != OrderStatus.pending &&
                order.status != OrderStatus.unknown) ...[
              SizedBox(height: space5),
              ReorderButton(orderId: order.id),
            ],
            if (order.status == OrderStatus.pending) ...[
              SizedBox(height: space5),
              FilledButton(
                onPressed: () => _pay(context),
                child: Text('Pay now'),
              ),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  foregroundColor: Theme.of(context).colorScheme.error,
                ),
                onPressed: () => _cancel(context, ref),
                child: Text('Cancel order'),
              ),
            ],
          ],
        ),
        AsyncError(:final error) => ErrorView(
          error: error,
          onRetry: () => ref.invalidate(orderProvider(id)),
        ),
        _ => LoadingView(),
      },
    );
  }

  Widget _total(String label, String value) => Row(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    children: [Text(label), Text(value)],
  );
}

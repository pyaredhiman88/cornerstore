import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../models/cart.dart';
import '../providers/orders_provider.dart';
import '../theme/theme.dart';
import '../widgets/state_views.dart';
import '../widgets/status_badge.dart';

class OrdersScreen extends ConsumerWidget {
  const OrdersScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final orders = ref.watch(ordersProvider);
    return Scaffold(
      appBar: AppBar(title: Text('Your orders')),
      // a refresh keeps showing the list it has (skipLoadingOnRefresh)
      body: asyncView(
        orders,
        retry: () => ref.invalidate(ordersProvider),
        data: (list) => list.items.isEmpty
            ? EmptyView(
                icon: Icons.receipt_long_outlined,
                message: "You haven't placed any orders yet.",
                action: 'Start shopping',
                onAction: () => context.go('/'),
              )
            : RefreshIndicator(
                onRefresh: () => ref.refresh(ordersProvider.future),
                child: NotificationListener<ScrollNotification>(
                  onNotification: (n) {
                    if (n.metrics.extentAfter < 300) {
                      ref.read(ordersProvider.notifier).loadMore();
                    }
                    return false;
                  },
                  child: ListView.builder(
                    physics: AlwaysScrollableScrollPhysics(),
                    itemCount: list.items.length + (list.loadingMore ? 1 : 0),
                    itemBuilder: (context, i) {
                      if (i == list.items.length) {
                        return Padding(
                          padding: EdgeInsets.all(space4),
                          child: Center(child: CircularProgressIndicator()),
                        );
                      }
                      final order = list.items[i];
                      final items = order.itemCount == 1
                          ? '1 item'
                          : '${order.itemCount} items';
                      return ListTile(
                        title: Text(
                          'Order ${order.id} · '
                          '${DateFormat.yMMMd().format(order.createdAt)}',
                        ),
                        subtitle: Text('$items · ${money(order.total)}'),
                        trailing: StatusBadge(status: order.status),
                        onTap: () => context.go('/orders/${order.id}'),
                      );
                    },
                  ),
                ),
              ),
      ),
    );
  }
}

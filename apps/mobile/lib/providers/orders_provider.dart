import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/order.dart';
import '../services/api_client.dart';

// Newest first, ten at a time. Kept alive: the tab shows these at once, then refreshes quietly.
class OrdersNotifier extends AsyncNotifier<OrderPage> {
  @override
  Future<OrderPage> build() => fetch(1);

  Future<OrderPage> fetch(int page) async {
    final body = await apiClient.get('/api/v1/orders?page=$page&limit=10');
    return OrderPage.fromJson(body as Map<String, dynamic>);
  }

  Future<void> loadMore() async {
    final list = state.value;
    if (list == null || state.isLoading || list.loadingMore || !list.hasMore) {
      return;
    }
    state = AsyncData(
      OrderPage(
        items: list.items,
        page: list.page,
        pages: list.pages,
        loadingMore: true,
      ),
    );
    try {
      final next = await fetch(list.page + 1);
      state = AsyncData(
        OrderPage(
          items: [...list.items, ...next.items],
          page: next.page,
          pages: next.pages,
        ),
      );
    } on ApiException {
      state = AsyncData(list);
    }
  }
}

final ordersProvider = AsyncNotifierProvider(OrdersNotifier.new);

final orderProvider = FutureProvider.autoDispose.family<Order, int>((
  ref,
  id,
) async {
  final body = await apiClient.get('/api/v1/orders/$id');
  return Order.fromJson(body as Map<String, dynamic>);
});

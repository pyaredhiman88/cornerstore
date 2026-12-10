// Two shapes from the API: a summary for the list, and the whole order for its screen.
// Dates arrive in UTC; toLocal() shows them in the phone's time zone.
enum OrderStatus {
  pending,
  paid,
  shipped,
  delivered,
  cancelled,
  unknown;

  // forgiving: a status this app has never heard of (a newer server) becomes unknown, not a crash
  static OrderStatus parse(String name) =>
      values.where((s) => s.name == name).firstOrNull ?? unknown;
}

class OrderSummary {
  const OrderSummary({
    required this.id,
    required this.createdAt,
    required this.status,
    required this.total,
    required this.itemCount,
  });

  factory OrderSummary.fromJson(Map<String, dynamic> json) => OrderSummary(
    id: json['id'] as int,
    createdAt: DateTime.parse(json['createdAt'] as String).toLocal(),
    status: OrderStatus.parse(json['status'] as String),
    total: json['total'] as int,
    itemCount: json['itemCount'] as int,
  );

  final int id;
  final DateTime createdAt;
  final OrderStatus status;
  final int total;
  final int itemCount;
}

class OrderPage {
  const OrderPage({
    required this.items,
    required this.page,
    required this.pages,
    this.loadingMore = false,
  });

  factory OrderPage.fromJson(Map<String, dynamic> json) => OrderPage(
    items: [
      for (final item in json['items'] as List)
        OrderSummary.fromJson(item as Map<String, dynamic>),
    ],
    page: json['page'] as int,
    pages: json['pages'] as int,
  );

  final List<OrderSummary> items;
  final int page;
  final int pages;
  final bool loadingMore;

  bool get hasMore => page < pages;
}

class OrderLine {
  const OrderLine({
    required this.productId,
    required this.name,
    required this.quantity,
    required this.lineTotal,
  });

  factory OrderLine.fromJson(Map<String, dynamic> json) => OrderLine(
    productId: json['productId'] as int,
    name: json['name'] as String,
    quantity: json['quantity'] as int,
    lineTotal: json['lineTotal'] as int,
  );

  final int productId;
  final String name;
  final int quantity;
  final int lineTotal;
}

class Order {
  const Order({
    required this.id,
    required this.createdAt,
    required this.status,
    required this.lines,
    required this.subtotal,
    required this.shipping,
    required this.total,
    this.shipTo,
  });

  factory Order.fromJson(Map<String, dynamic> json) {
    final address = json['address'] as Map<String, dynamic>?;
    return Order(
      id: json['id'] as int,
      createdAt: DateTime.parse(json['createdAt'] as String).toLocal(),
      status: OrderStatus.parse(json['status'] as String),
      lines: [
        for (final line in json['lines'] as List)
          OrderLine.fromJson(line as Map<String, dynamic>),
      ],
      subtotal: json['subtotal'] as int,
      shipping: json['shipping'] as int,
      total: json['total'] as int,
      // the address as it was when the order was placed (older orders may have none)
      shipTo: address == null
          ? null
          : [
              address['fullName'],
              address['line1'],
              address['city'],
              address['postcode'],
            ].whereType<String>().join(', '),
    );
  }

  final int id;
  final DateTime createdAt;
  final OrderStatus status;
  final List<OrderLine> lines;
  final int subtotal;
  final int shipping;
  final int total;
  final String? shipTo;
}

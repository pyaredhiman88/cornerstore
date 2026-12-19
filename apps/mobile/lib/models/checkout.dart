// GET /api/v1/checkout: the cart, checked against today's prices and stock. Each line may carry a problem.
class ReviewLine {
  const ReviewLine({
    required this.productId,
    required this.name,
    required this.quantity,
    required this.lineTotal,
    required this.stock,
    this.problem,
  });

  final int productId;
  final String name;
  final int quantity;
  final int lineTotal;
  final int stock;
  final String? problem;

  factory ReviewLine.fromJson(Map<String, dynamic> json) => ReviewLine(
    productId: json['productId'] as int,
    name: json['name'] as String,
    quantity: json['quantity'] as int,
    lineTotal: json['lineTotal'] as int,
    stock: json['stock'] as int,
    problem: json['problem'] as String?,
  );
}

class Review {
  const Review({
    required this.canCheckout,
    required this.lines,
    required this.subtotal,
    required this.shipping,
    required this.total,
    this.tax,
  });

  final bool canCheckout;
  final List<ReviewLine> lines;
  final int subtotal;
  final int shipping;
  final int total;
  // null until a delivery address is chosen: the tax service needs to know where it's going
  final int? tax;

  factory Review.fromJson(Map<String, dynamic> json) => Review(
    canCheckout: json['canCheckout'] as bool,
    lines: [
      for (final line in json['lines'] as List)
        ReviewLine.fromJson(line as Map<String, dynamic>),
    ],
    subtotal: json['subtotal'] as int,
    shipping: json['shipping'] as int,
    total: json['total'] as int,
    tax: json['tax'] as int?,
  );
}

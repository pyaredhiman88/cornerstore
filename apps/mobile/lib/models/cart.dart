// The server's cart: it names the products and works out every total. The app only shows them.
class CartLine {
  const CartLine({
    required this.productId,
    required this.name,
    required this.price,
    required this.quantity,
    required this.lineTotal,
  });

  final int productId;
  final String name;
  final int price;
  final int quantity;
  final int lineTotal;

  factory CartLine.fromJson(Map<String, dynamic> json) => CartLine(
    productId: json['productId'] as int,
    name: json['name'] as String,
    price: json['price'] as int,
    quantity: json['quantity'] as int,
    lineTotal: json['lineTotal'] as int,
  );
}

class Cart {
  const Cart({
    required this.items,
    required this.subtotal,
    required this.shipping,
    required this.total,
  });

  final List<CartLine> items;
  final int subtotal;
  final int shipping;
  final int total;

  static const empty = Cart(items: [], subtotal: 0, shipping: 0, total: 0);

  factory Cart.fromJson(Map<String, dynamic> json) => Cart(
    items: [
      for (final line in json['items'] as List)
        CartLine.fromJson(line as Map<String, dynamic>),
    ],
    subtotal: json['subtotal'] as int,
    shipping: json['shipping'] as int,
    total: json['total'] as int,
  );

  int get count => items.fold(0, (sum, line) => sum + line.quantity);

  int quantityOf(int productId) {
    for (final line in items) {
      if (line.productId == productId) return line.quantity;
    }
    return 0;
  }

  // shown while the server answers: the new quantity, the old totals
  Cart withQuantity(int productId, int quantity) => Cart(
    items: [
      for (final line in items)
        if (line.productId == productId)
          CartLine(
            productId: productId,
            name: line.name,
            price: line.price,
            quantity: quantity,
            lineTotal: line.lineTotal,
          )
        else
          line,
    ],
    subtotal: subtotal,
    shipping: shipping,
    total: total,
  );

  // a product that isn't in the cart yet: its new line, priced by the phone until the server answers
  Cart withLine(CartLine line) => Cart(
    items: [...items, line],
    subtotal: subtotal,
    shipping: shipping,
    total: total,
  );

  Cart without(int productId) => Cart(
    items: items.where((line) => line.productId != productId).toList(),
    subtotal: subtotal,
    shipping: shipping,
    total: total,
  );
}

String money(int cents) => '\$${(cents / 100).toStringAsFixed(2)}';

import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/models/cart.dart';
import 'package:mobile/validators.dart';

void main() {
  test('counts every item in the cart', () {
    final cart = Cart.fromJson({
      'items': [
        {
          'productId': 5,
          'name': 'Coffee Mug',
          'price': 1200,
          'quantity': 2,
          'lineTotal': 2400,
        },
        {
          'productId': 3,
          'name': 'Backpack',
          'price': 4500,
          'quantity': 1,
          'lineTotal': 4500,
        },
      ],
      'subtotal': 6900,
      'shipping': 0,
      'total': 6900,
    });
    expect(cart.count, 3);
    expect(cart.quantityOf(5), 2);
    expect(cart.quantityOf(6), 0);
  });

  test('an email needs an @', () {
    expect(validEmail(''), 'Enter your email');
    expect(validEmail('maya.example.com'), 'Enter a valid email');
    expect(validEmail('maya@example.com'), isNull);
  });
}

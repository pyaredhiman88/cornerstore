import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/models/product.dart';
import 'package:mobile/widgets/product_card.dart';

void main() {
  testWidgets('shows the name and the price, and reacts to a tap', (
    tester,
  ) async {
    var taps = 0;
    final mug = Product(
      id: 5,
      name: 'Coffee Mug',
      priceCents: 1200,
      category: 'home',
    );
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 200,
            height: 300,
            child: ProductCard(product: mug, onTap: () => taps++),
          ),
        ),
      ),
    );
    expect(find.text('Coffee Mug'), findsOneWidget);
    expect(find.text('\$12.00'), findsOneWidget);
    await tester.tap(find.text('Coffee Mug'));
    await tester.pump();
    expect(taps, 1);
  });
}

import 'package:material_ui/material_ui.dart';

import '../data/sample_products.dart';

final many = [for (var i = 0; i < 5000; i++) products[i % products.length]];

class LongList extends StatelessWidget {
  const LongList({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('5000 products')),
      body: ListView.builder(
        itemCount: many.length,
        itemBuilder: (context, i) => ListTile(
          title: Text('${i + 1}. ${many[i].name}'),
          subtitle: Text(many[i].priceLabel),
        ),
      ),
    );
  }
}

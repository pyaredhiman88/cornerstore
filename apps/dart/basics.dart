void main() {
  print('Hello from Dart');
  String name = 'Coffee Mug';
  int stock = 40;
  double rating = 4.5;
  bool onSale = false;
  print('$name $stock $rating $onSale');
  var product = 'Desk Lamp';
  final price = 1200;
  const shop = 'Cornerstore';
  print('$product at $shop, $price cents');
  print('$name costs \$${price / 100}');
  print(7 / 2);
  print(1200 / 100);
  print(7 ~/ 2);
  print(0.1 + 0.2);
  final cart = [5, 3, 5];
  cart.add(7);
  print(cart.where((id) => id == 5).length);
  print(cart.map((id) => id * 2));
  print(cart.map((id) => id * 2).toList());
  final prices = {'mug': 1200, 'lamp': 3500};
  print(prices['mug']);
  print(prices['sofa']);
}

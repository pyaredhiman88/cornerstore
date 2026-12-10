int lineTotal(int priceCents, int quantity) => priceCents * quantity;

String describe({required String name, required int priceCents, bool onSale = false}) =>
    '$name, $priceCents cents${onSale ? ', on sale' : ''}';

void main() {
  print(lineTotal(1200, 2));
  print(describe(name: 'Mug', priceCents: 1200));
  final nicknames = {'maya': 'M'};
  String? nickname = nicknames['sam'];
  if (nickname != null) {
    print(nickname.length);
  }
  print(nickname?.length);
  print(nickname ?? 'none');
}

Future<int> checkStock(int id) async {
  await Future.delayed(Duration(seconds: 1));
  if (id == 99) throw Exception('No such product');
  return 8;
}

void main() async {
  final result = checkStock(5);
  print(result);
  final stock = await checkStock(5);
  print(stock);
  final watch = Stopwatch()..start();
  await checkStock(1);
  await checkStock(2);
  print('two awaits: ${watch.elapsedMilliseconds ~/ 100 / 10} s');
  watch.reset();
  final both = await Future.wait([checkStock(1), checkStock(2)]);
  print('Future.wait: ${watch.elapsedMilliseconds ~/ 100 / 10} s $both');
  try {
    await checkStock(99);
  } catch (e) {
    print('Sorry: $e');
  }
}

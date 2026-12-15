import 'package:drift/drift.dart';

import 'local/database.dart';

// The shopkeeper's notebook: what the customer did to the cart, in order, until the server has it
class Outbox {
  Future<void> add(int productId, int quantity) => localDb
      .into(localDb.cartOutbox)
      .insert(
        CartOutboxCompanion.insert(productId: productId, quantity: quantity),
      );

  Future<List<CartOutboxData>> oldestFirst() {
    final query = localDb.select(localDb.cartOutbox)
      ..orderBy([(row) => OrderingTerm(expression: row.id)]);
    return query.get();
  }

  // crossed off: the server has it
  Future<void> done(int id) => (localDb.delete(
    localDb.cartOutbox,
  )..where((row) => row.id.equals(id))).go();

  // how many changes are still waiting, every time that changes
  Stream<int> watchWaiting() =>
      localDb.select(localDb.cartOutbox).watch().map((rows) => rows.length);
}

final outbox = Outbox();

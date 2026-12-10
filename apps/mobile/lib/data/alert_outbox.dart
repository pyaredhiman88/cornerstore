import 'package:drift/drift.dart';

import '../services/api_client.dart';
import 'local/database.dart';

// Requests made with no signal. Asking twice for one product keeps one row, the same rule as the server's table
class AlertsOutbox {
  Future<void> add(int productId) => localDb
      .into(localDb.alertOutbox)
      .insertOnConflictUpdate(
        AlertOutboxCompanion.insert(productId: Value(productId)),
      );

  Future<bool> has(int productId) async =>
      await (localDb.select(
        localDb.alertOutbox,
      )..where((row) => row.productId.equals(productId))).getSingleOrNull() !=
      null;

  // whether this product's request is still waiting, every time that changes
  Stream<bool> watch(int productId) =>
      (localDb.select(localDb.alertOutbox)
            ..where((row) => row.productId.equals(productId)))
          .watch()
          .map((rows) => rows.isNotEmpty);

  Future<void> remove(int productId) => (localDb.delete(
    localDb.alertOutbox,
  )..where((row) => row.productId.equals(productId))).go();

  // the signal's back: send each one. The server's PUT is safe to repeat, so a row sent twice does no harm
  Future<void> send() async {
    for (final row in await localDb.select(localDb.alertOutbox).get()) {
      try {
        await apiClient.put('/api/v1/stock-alerts/${row.productId}', {});
      } on ApiException catch (e) {
        final status = e.status;
        // still no signal, or signed out: keep it for next time
        if (status == null || status == 401 || status >= 500) return;
        // the server said no (back in stock already, or gone): nothing to wait for
      }
      await remove(row.productId);
    }
  }
}

final alertsOutbox = AlertsOutbox();

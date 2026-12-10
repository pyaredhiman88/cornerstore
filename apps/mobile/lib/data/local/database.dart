import 'package:drift/drift.dart';
import 'package:drift_flutter/drift_flutter.dart';

part 'database.g.dart';

// The phone's own copy of the shop window: the first page of products, as the server last sent it
class SavedProducts extends Table {
  IntColumn get id => integer()();
  TextColumn get name => text()();
  IntColumn get priceCents => integer()();
  BoolColumn get onSale => boolean()();
  TextColumn get image => text().nullable()();
  TextColumn get imageAlt => text().nullable()();
  TextColumn get category => text()();
  TextColumn get stockLabel => text().nullable()();
  // where it sits in the server's list, so the order matches
  IntColumn get position => integer()();
  // when we last got this row from the server
  DateTimeColumn get fetchedAt => dateTime()();

  @override
  Set<Column> get primaryKey => {id};
}

// The cart's notebook: changes made on this phone, waiting for the server. One row per change, oldest first
class CartOutbox extends Table {
  IntColumn get id => integer().autoIncrement()();
  IntColumn get productId => integer()();
  // the quantity the customer chose; 0 means take it out of the cart
  IntColumn get quantity => integer()();
}

// "Tell me when it's back", tapped with no signal: one row per product, sent when the signal returns
class AlertOutbox extends Table {
  IntColumn get productId => integer()();

  @override
  Set<Column> get primaryKey => {productId};
}

@DriftDatabase(tables: [SavedProducts, CartOutbox, AlertOutbox])
class LocalDatabase extends _$LocalDatabase {
  // one file, cornerstore.sqlite, in the app's own folder
  LocalDatabase() : super(driftDatabase(name: 'cornerstore'));

  @override
  int get schemaVersion => 3;

  // an older file gets the tables it's missing; what's saved stays
  @override
  MigrationStrategy get migration => MigrationStrategy(
    onUpgrade: (m, from, to) async {
      if (from < 2) await m.createTable(cartOutbox);
      if (from < 3) await m.createTable(alertOutbox);
    },
  );
}

final localDb = LocalDatabase();

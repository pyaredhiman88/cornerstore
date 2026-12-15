// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'database.dart';

// ignore_for_file: type=lint
class $SavedProductsTable extends SavedProducts
    with TableInfo<$SavedProductsTable, SavedProduct> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $SavedProductsTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<int> id = GeneratedColumn<int>(
    'id',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _nameMeta = const VerificationMeta('name');
  @override
  late final GeneratedColumn<String> name = GeneratedColumn<String>(
    'name',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _priceCentsMeta = const VerificationMeta(
    'priceCents',
  );
  @override
  late final GeneratedColumn<int> priceCents = GeneratedColumn<int>(
    'price_cents',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _onSaleMeta = const VerificationMeta('onSale');
  @override
  late final GeneratedColumn<bool> onSale = GeneratedColumn<bool>(
    'on_sale',
    aliasedName,
    false,
    type: DriftSqlType.bool,
    requiredDuringInsert: true,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'CHECK ("on_sale" IN (0, 1))',
    ),
  );
  static const VerificationMeta _imageMeta = const VerificationMeta('image');
  @override
  late final GeneratedColumn<String> image = GeneratedColumn<String>(
    'image',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _imageAltMeta = const VerificationMeta(
    'imageAlt',
  );
  @override
  late final GeneratedColumn<String> imageAlt = GeneratedColumn<String>(
    'image_alt',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _categoryMeta = const VerificationMeta(
    'category',
  );
  @override
  late final GeneratedColumn<String> category = GeneratedColumn<String>(
    'category',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _stockLabelMeta = const VerificationMeta(
    'stockLabel',
  );
  @override
  late final GeneratedColumn<String> stockLabel = GeneratedColumn<String>(
    'stock_label',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _positionMeta = const VerificationMeta(
    'position',
  );
  @override
  late final GeneratedColumn<int> position = GeneratedColumn<int>(
    'position',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _fetchedAtMeta = const VerificationMeta(
    'fetchedAt',
  );
  @override
  late final GeneratedColumn<DateTime> fetchedAt = GeneratedColumn<DateTime>(
    'fetched_at',
    aliasedName,
    false,
    type: DriftSqlType.dateTime,
    requiredDuringInsert: true,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    name,
    priceCents,
    onSale,
    image,
    imageAlt,
    category,
    stockLabel,
    position,
    fetchedAt,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'saved_products';
  @override
  VerificationContext validateIntegrity(
    Insertable<SavedProduct> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    }
    if (data.containsKey('name')) {
      context.handle(
        _nameMeta,
        name.isAcceptableOrUnknown(data['name']!, _nameMeta),
      );
    } else if (isInserting) {
      context.missing(_nameMeta);
    }
    if (data.containsKey('price_cents')) {
      context.handle(
        _priceCentsMeta,
        priceCents.isAcceptableOrUnknown(data['price_cents']!, _priceCentsMeta),
      );
    } else if (isInserting) {
      context.missing(_priceCentsMeta);
    }
    if (data.containsKey('on_sale')) {
      context.handle(
        _onSaleMeta,
        onSale.isAcceptableOrUnknown(data['on_sale']!, _onSaleMeta),
      );
    } else if (isInserting) {
      context.missing(_onSaleMeta);
    }
    if (data.containsKey('image')) {
      context.handle(
        _imageMeta,
        image.isAcceptableOrUnknown(data['image']!, _imageMeta),
      );
    }
    if (data.containsKey('image_alt')) {
      context.handle(
        _imageAltMeta,
        imageAlt.isAcceptableOrUnknown(data['image_alt']!, _imageAltMeta),
      );
    }
    if (data.containsKey('category')) {
      context.handle(
        _categoryMeta,
        category.isAcceptableOrUnknown(data['category']!, _categoryMeta),
      );
    } else if (isInserting) {
      context.missing(_categoryMeta);
    }
    if (data.containsKey('stock_label')) {
      context.handle(
        _stockLabelMeta,
        stockLabel.isAcceptableOrUnknown(data['stock_label']!, _stockLabelMeta),
      );
    }
    if (data.containsKey('position')) {
      context.handle(
        _positionMeta,
        position.isAcceptableOrUnknown(data['position']!, _positionMeta),
      );
    } else if (isInserting) {
      context.missing(_positionMeta);
    }
    if (data.containsKey('fetched_at')) {
      context.handle(
        _fetchedAtMeta,
        fetchedAt.isAcceptableOrUnknown(data['fetched_at']!, _fetchedAtMeta),
      );
    } else if (isInserting) {
      context.missing(_fetchedAtMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  SavedProduct map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return SavedProduct(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}id'],
      )!,
      name: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}name'],
      )!,
      priceCents: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}price_cents'],
      )!,
      onSale: attachedDatabase.typeMapping.read(
        DriftSqlType.bool,
        data['${effectivePrefix}on_sale'],
      )!,
      image: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}image'],
      ),
      imageAlt: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}image_alt'],
      ),
      category: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}category'],
      )!,
      stockLabel: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}stock_label'],
      ),
      position: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}position'],
      )!,
      fetchedAt: attachedDatabase.typeMapping.read(
        DriftSqlType.dateTime,
        data['${effectivePrefix}fetched_at'],
      )!,
    );
  }

  @override
  $SavedProductsTable createAlias(String alias) {
    return $SavedProductsTable(attachedDatabase, alias);
  }
}

class SavedProduct extends DataClass implements Insertable<SavedProduct> {
  final int id;
  final String name;
  final int priceCents;
  final bool onSale;
  final String? image;
  final String? imageAlt;
  final String category;
  final String? stockLabel;
  final int position;
  final DateTime fetchedAt;
  const SavedProduct({
    required this.id,
    required this.name,
    required this.priceCents,
    required this.onSale,
    this.image,
    this.imageAlt,
    required this.category,
    this.stockLabel,
    required this.position,
    required this.fetchedAt,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<int>(id);
    map['name'] = Variable<String>(name);
    map['price_cents'] = Variable<int>(priceCents);
    map['on_sale'] = Variable<bool>(onSale);
    if (!nullToAbsent || image != null) {
      map['image'] = Variable<String>(image);
    }
    if (!nullToAbsent || imageAlt != null) {
      map['image_alt'] = Variable<String>(imageAlt);
    }
    map['category'] = Variable<String>(category);
    if (!nullToAbsent || stockLabel != null) {
      map['stock_label'] = Variable<String>(stockLabel);
    }
    map['position'] = Variable<int>(position);
    map['fetched_at'] = Variable<DateTime>(fetchedAt);
    return map;
  }

  SavedProductsCompanion toCompanion(bool nullToAbsent) {
    return SavedProductsCompanion(
      id: Value(id),
      name: Value(name),
      priceCents: Value(priceCents),
      onSale: Value(onSale),
      image: image == null && nullToAbsent
          ? const Value.absent()
          : Value(image),
      imageAlt: imageAlt == null && nullToAbsent
          ? const Value.absent()
          : Value(imageAlt),
      category: Value(category),
      stockLabel: stockLabel == null && nullToAbsent
          ? const Value.absent()
          : Value(stockLabel),
      position: Value(position),
      fetchedAt: Value(fetchedAt),
    );
  }

  factory SavedProduct.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return SavedProduct(
      id: serializer.fromJson<int>(json['id']),
      name: serializer.fromJson<String>(json['name']),
      priceCents: serializer.fromJson<int>(json['priceCents']),
      onSale: serializer.fromJson<bool>(json['onSale']),
      image: serializer.fromJson<String?>(json['image']),
      imageAlt: serializer.fromJson<String?>(json['imageAlt']),
      category: serializer.fromJson<String>(json['category']),
      stockLabel: serializer.fromJson<String?>(json['stockLabel']),
      position: serializer.fromJson<int>(json['position']),
      fetchedAt: serializer.fromJson<DateTime>(json['fetchedAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<int>(id),
      'name': serializer.toJson<String>(name),
      'priceCents': serializer.toJson<int>(priceCents),
      'onSale': serializer.toJson<bool>(onSale),
      'image': serializer.toJson<String?>(image),
      'imageAlt': serializer.toJson<String?>(imageAlt),
      'category': serializer.toJson<String>(category),
      'stockLabel': serializer.toJson<String?>(stockLabel),
      'position': serializer.toJson<int>(position),
      'fetchedAt': serializer.toJson<DateTime>(fetchedAt),
    };
  }

  SavedProduct copyWith({
    int? id,
    String? name,
    int? priceCents,
    bool? onSale,
    Value<String?> image = const Value.absent(),
    Value<String?> imageAlt = const Value.absent(),
    String? category,
    Value<String?> stockLabel = const Value.absent(),
    int? position,
    DateTime? fetchedAt,
  }) => SavedProduct(
    id: id ?? this.id,
    name: name ?? this.name,
    priceCents: priceCents ?? this.priceCents,
    onSale: onSale ?? this.onSale,
    image: image.present ? image.value : this.image,
    imageAlt: imageAlt.present ? imageAlt.value : this.imageAlt,
    category: category ?? this.category,
    stockLabel: stockLabel.present ? stockLabel.value : this.stockLabel,
    position: position ?? this.position,
    fetchedAt: fetchedAt ?? this.fetchedAt,
  );
  SavedProduct copyWithCompanion(SavedProductsCompanion data) {
    return SavedProduct(
      id: data.id.present ? data.id.value : this.id,
      name: data.name.present ? data.name.value : this.name,
      priceCents: data.priceCents.present
          ? data.priceCents.value
          : this.priceCents,
      onSale: data.onSale.present ? data.onSale.value : this.onSale,
      image: data.image.present ? data.image.value : this.image,
      imageAlt: data.imageAlt.present ? data.imageAlt.value : this.imageAlt,
      category: data.category.present ? data.category.value : this.category,
      stockLabel: data.stockLabel.present
          ? data.stockLabel.value
          : this.stockLabel,
      position: data.position.present ? data.position.value : this.position,
      fetchedAt: data.fetchedAt.present ? data.fetchedAt.value : this.fetchedAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('SavedProduct(')
          ..write('id: $id, ')
          ..write('name: $name, ')
          ..write('priceCents: $priceCents, ')
          ..write('onSale: $onSale, ')
          ..write('image: $image, ')
          ..write('imageAlt: $imageAlt, ')
          ..write('category: $category, ')
          ..write('stockLabel: $stockLabel, ')
          ..write('position: $position, ')
          ..write('fetchedAt: $fetchedAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    id,
    name,
    priceCents,
    onSale,
    image,
    imageAlt,
    category,
    stockLabel,
    position,
    fetchedAt,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is SavedProduct &&
          other.id == this.id &&
          other.name == this.name &&
          other.priceCents == this.priceCents &&
          other.onSale == this.onSale &&
          other.image == this.image &&
          other.imageAlt == this.imageAlt &&
          other.category == this.category &&
          other.stockLabel == this.stockLabel &&
          other.position == this.position &&
          other.fetchedAt == this.fetchedAt);
}

class SavedProductsCompanion extends UpdateCompanion<SavedProduct> {
  final Value<int> id;
  final Value<String> name;
  final Value<int> priceCents;
  final Value<bool> onSale;
  final Value<String?> image;
  final Value<String?> imageAlt;
  final Value<String> category;
  final Value<String?> stockLabel;
  final Value<int> position;
  final Value<DateTime> fetchedAt;
  const SavedProductsCompanion({
    this.id = const Value.absent(),
    this.name = const Value.absent(),
    this.priceCents = const Value.absent(),
    this.onSale = const Value.absent(),
    this.image = const Value.absent(),
    this.imageAlt = const Value.absent(),
    this.category = const Value.absent(),
    this.stockLabel = const Value.absent(),
    this.position = const Value.absent(),
    this.fetchedAt = const Value.absent(),
  });
  SavedProductsCompanion.insert({
    this.id = const Value.absent(),
    required String name,
    required int priceCents,
    required bool onSale,
    this.image = const Value.absent(),
    this.imageAlt = const Value.absent(),
    required String category,
    this.stockLabel = const Value.absent(),
    required int position,
    required DateTime fetchedAt,
  }) : name = Value(name),
       priceCents = Value(priceCents),
       onSale = Value(onSale),
       category = Value(category),
       position = Value(position),
       fetchedAt = Value(fetchedAt);
  static Insertable<SavedProduct> custom({
    Expression<int>? id,
    Expression<String>? name,
    Expression<int>? priceCents,
    Expression<bool>? onSale,
    Expression<String>? image,
    Expression<String>? imageAlt,
    Expression<String>? category,
    Expression<String>? stockLabel,
    Expression<int>? position,
    Expression<DateTime>? fetchedAt,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (name != null) 'name': name,
      if (priceCents != null) 'price_cents': priceCents,
      if (onSale != null) 'on_sale': onSale,
      if (image != null) 'image': image,
      if (imageAlt != null) 'image_alt': imageAlt,
      if (category != null) 'category': category,
      if (stockLabel != null) 'stock_label': stockLabel,
      if (position != null) 'position': position,
      if (fetchedAt != null) 'fetched_at': fetchedAt,
    });
  }

  SavedProductsCompanion copyWith({
    Value<int>? id,
    Value<String>? name,
    Value<int>? priceCents,
    Value<bool>? onSale,
    Value<String?>? image,
    Value<String?>? imageAlt,
    Value<String>? category,
    Value<String?>? stockLabel,
    Value<int>? position,
    Value<DateTime>? fetchedAt,
  }) {
    return SavedProductsCompanion(
      id: id ?? this.id,
      name: name ?? this.name,
      priceCents: priceCents ?? this.priceCents,
      onSale: onSale ?? this.onSale,
      image: image ?? this.image,
      imageAlt: imageAlt ?? this.imageAlt,
      category: category ?? this.category,
      stockLabel: stockLabel ?? this.stockLabel,
      position: position ?? this.position,
      fetchedAt: fetchedAt ?? this.fetchedAt,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<int>(id.value);
    }
    if (name.present) {
      map['name'] = Variable<String>(name.value);
    }
    if (priceCents.present) {
      map['price_cents'] = Variable<int>(priceCents.value);
    }
    if (onSale.present) {
      map['on_sale'] = Variable<bool>(onSale.value);
    }
    if (image.present) {
      map['image'] = Variable<String>(image.value);
    }
    if (imageAlt.present) {
      map['image_alt'] = Variable<String>(imageAlt.value);
    }
    if (category.present) {
      map['category'] = Variable<String>(category.value);
    }
    if (stockLabel.present) {
      map['stock_label'] = Variable<String>(stockLabel.value);
    }
    if (position.present) {
      map['position'] = Variable<int>(position.value);
    }
    if (fetchedAt.present) {
      map['fetched_at'] = Variable<DateTime>(fetchedAt.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('SavedProductsCompanion(')
          ..write('id: $id, ')
          ..write('name: $name, ')
          ..write('priceCents: $priceCents, ')
          ..write('onSale: $onSale, ')
          ..write('image: $image, ')
          ..write('imageAlt: $imageAlt, ')
          ..write('category: $category, ')
          ..write('stockLabel: $stockLabel, ')
          ..write('position: $position, ')
          ..write('fetchedAt: $fetchedAt')
          ..write(')'))
        .toString();
  }
}

class $CartOutboxTable extends CartOutbox
    with TableInfo<$CartOutboxTable, CartOutboxData> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $CartOutboxTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<int> id = GeneratedColumn<int>(
    'id',
    aliasedName,
    false,
    hasAutoIncrement: true,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'PRIMARY KEY AUTOINCREMENT',
    ),
  );
  static const VerificationMeta _productIdMeta = const VerificationMeta(
    'productId',
  );
  @override
  late final GeneratedColumn<int> productId = GeneratedColumn<int>(
    'product_id',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _quantityMeta = const VerificationMeta(
    'quantity',
  );
  @override
  late final GeneratedColumn<int> quantity = GeneratedColumn<int>(
    'quantity',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  @override
  List<GeneratedColumn> get $columns => [id, productId, quantity];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'cart_outbox';
  @override
  VerificationContext validateIntegrity(
    Insertable<CartOutboxData> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    }
    if (data.containsKey('product_id')) {
      context.handle(
        _productIdMeta,
        productId.isAcceptableOrUnknown(data['product_id']!, _productIdMeta),
      );
    } else if (isInserting) {
      context.missing(_productIdMeta);
    }
    if (data.containsKey('quantity')) {
      context.handle(
        _quantityMeta,
        quantity.isAcceptableOrUnknown(data['quantity']!, _quantityMeta),
      );
    } else if (isInserting) {
      context.missing(_quantityMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  CartOutboxData map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return CartOutboxData(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}id'],
      )!,
      productId: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}product_id'],
      )!,
      quantity: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}quantity'],
      )!,
    );
  }

  @override
  $CartOutboxTable createAlias(String alias) {
    return $CartOutboxTable(attachedDatabase, alias);
  }
}

class CartOutboxData extends DataClass implements Insertable<CartOutboxData> {
  final int id;
  final int productId;
  final int quantity;
  const CartOutboxData({
    required this.id,
    required this.productId,
    required this.quantity,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<int>(id);
    map['product_id'] = Variable<int>(productId);
    map['quantity'] = Variable<int>(quantity);
    return map;
  }

  CartOutboxCompanion toCompanion(bool nullToAbsent) {
    return CartOutboxCompanion(
      id: Value(id),
      productId: Value(productId),
      quantity: Value(quantity),
    );
  }

  factory CartOutboxData.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return CartOutboxData(
      id: serializer.fromJson<int>(json['id']),
      productId: serializer.fromJson<int>(json['productId']),
      quantity: serializer.fromJson<int>(json['quantity']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<int>(id),
      'productId': serializer.toJson<int>(productId),
      'quantity': serializer.toJson<int>(quantity),
    };
  }

  CartOutboxData copyWith({int? id, int? productId, int? quantity}) =>
      CartOutboxData(
        id: id ?? this.id,
        productId: productId ?? this.productId,
        quantity: quantity ?? this.quantity,
      );
  CartOutboxData copyWithCompanion(CartOutboxCompanion data) {
    return CartOutboxData(
      id: data.id.present ? data.id.value : this.id,
      productId: data.productId.present ? data.productId.value : this.productId,
      quantity: data.quantity.present ? data.quantity.value : this.quantity,
    );
  }

  @override
  String toString() {
    return (StringBuffer('CartOutboxData(')
          ..write('id: $id, ')
          ..write('productId: $productId, ')
          ..write('quantity: $quantity')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(id, productId, quantity);
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is CartOutboxData &&
          other.id == this.id &&
          other.productId == this.productId &&
          other.quantity == this.quantity);
}

class CartOutboxCompanion extends UpdateCompanion<CartOutboxData> {
  final Value<int> id;
  final Value<int> productId;
  final Value<int> quantity;
  const CartOutboxCompanion({
    this.id = const Value.absent(),
    this.productId = const Value.absent(),
    this.quantity = const Value.absent(),
  });
  CartOutboxCompanion.insert({
    this.id = const Value.absent(),
    required int productId,
    required int quantity,
  }) : productId = Value(productId),
       quantity = Value(quantity);
  static Insertable<CartOutboxData> custom({
    Expression<int>? id,
    Expression<int>? productId,
    Expression<int>? quantity,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (productId != null) 'product_id': productId,
      if (quantity != null) 'quantity': quantity,
    });
  }

  CartOutboxCompanion copyWith({
    Value<int>? id,
    Value<int>? productId,
    Value<int>? quantity,
  }) {
    return CartOutboxCompanion(
      id: id ?? this.id,
      productId: productId ?? this.productId,
      quantity: quantity ?? this.quantity,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<int>(id.value);
    }
    if (productId.present) {
      map['product_id'] = Variable<int>(productId.value);
    }
    if (quantity.present) {
      map['quantity'] = Variable<int>(quantity.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('CartOutboxCompanion(')
          ..write('id: $id, ')
          ..write('productId: $productId, ')
          ..write('quantity: $quantity')
          ..write(')'))
        .toString();
  }
}

class $AlertOutboxTable extends AlertOutbox
    with TableInfo<$AlertOutboxTable, AlertOutboxData> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $AlertOutboxTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _productIdMeta = const VerificationMeta(
    'productId',
  );
  @override
  late final GeneratedColumn<int> productId = GeneratedColumn<int>(
    'product_id',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
  );
  @override
  List<GeneratedColumn> get $columns => [productId];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'alert_outbox';
  @override
  VerificationContext validateIntegrity(
    Insertable<AlertOutboxData> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('product_id')) {
      context.handle(
        _productIdMeta,
        productId.isAcceptableOrUnknown(data['product_id']!, _productIdMeta),
      );
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {productId};
  @override
  AlertOutboxData map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return AlertOutboxData(
      productId: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}product_id'],
      )!,
    );
  }

  @override
  $AlertOutboxTable createAlias(String alias) {
    return $AlertOutboxTable(attachedDatabase, alias);
  }
}

class AlertOutboxData extends DataClass implements Insertable<AlertOutboxData> {
  final int productId;
  const AlertOutboxData({required this.productId});
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['product_id'] = Variable<int>(productId);
    return map;
  }

  AlertOutboxCompanion toCompanion(bool nullToAbsent) {
    return AlertOutboxCompanion(productId: Value(productId));
  }

  factory AlertOutboxData.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return AlertOutboxData(
      productId: serializer.fromJson<int>(json['productId']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{'productId': serializer.toJson<int>(productId)};
  }

  AlertOutboxData copyWith({int? productId}) =>
      AlertOutboxData(productId: productId ?? this.productId);
  AlertOutboxData copyWithCompanion(AlertOutboxCompanion data) {
    return AlertOutboxData(
      productId: data.productId.present ? data.productId.value : this.productId,
    );
  }

  @override
  String toString() {
    return (StringBuffer('AlertOutboxData(')
          ..write('productId: $productId')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => productId.hashCode;
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is AlertOutboxData && other.productId == this.productId);
}

class AlertOutboxCompanion extends UpdateCompanion<AlertOutboxData> {
  final Value<int> productId;
  const AlertOutboxCompanion({this.productId = const Value.absent()});
  AlertOutboxCompanion.insert({this.productId = const Value.absent()});
  static Insertable<AlertOutboxData> custom({Expression<int>? productId}) {
    return RawValuesInsertable({
      if (productId != null) 'product_id': productId,
    });
  }

  AlertOutboxCompanion copyWith({Value<int>? productId}) {
    return AlertOutboxCompanion(productId: productId ?? this.productId);
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (productId.present) {
      map['product_id'] = Variable<int>(productId.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('AlertOutboxCompanion(')
          ..write('productId: $productId')
          ..write(')'))
        .toString();
  }
}

abstract class _$LocalDatabase extends GeneratedDatabase {
  _$LocalDatabase(QueryExecutor e) : super(e);
  $LocalDatabaseManager get managers => $LocalDatabaseManager(this);
  late final $SavedProductsTable savedProducts = $SavedProductsTable(this);
  late final $CartOutboxTable cartOutbox = $CartOutboxTable(this);
  late final $AlertOutboxTable alertOutbox = $AlertOutboxTable(this);
  @override
  Iterable<TableInfo<Table, Object?>> get allTables =>
      allSchemaEntities.whereType<TableInfo<Table, Object?>>();
  @override
  List<DatabaseSchemaEntity> get allSchemaEntities => [
    savedProducts,
    cartOutbox,
    alertOutbox,
  ];
}

typedef $$SavedProductsTableCreateCompanionBuilder =
    SavedProductsCompanion Function({
      Value<int> id,
      required String name,
      required int priceCents,
      required bool onSale,
      Value<String?> image,
      Value<String?> imageAlt,
      required String category,
      Value<String?> stockLabel,
      required int position,
      required DateTime fetchedAt,
    });
typedef $$SavedProductsTableUpdateCompanionBuilder =
    SavedProductsCompanion Function({
      Value<int> id,
      Value<String> name,
      Value<int> priceCents,
      Value<bool> onSale,
      Value<String?> image,
      Value<String?> imageAlt,
      Value<String> category,
      Value<String?> stockLabel,
      Value<int> position,
      Value<DateTime> fetchedAt,
    });

class $$SavedProductsTableFilterComposer
    extends Composer<_$LocalDatabase, $SavedProductsTable> {
  $$SavedProductsTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<int> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get name => $composableBuilder(
    column: $table.name,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get priceCents => $composableBuilder(
    column: $table.priceCents,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<bool> get onSale => $composableBuilder(
    column: $table.onSale,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get image => $composableBuilder(
    column: $table.image,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get imageAlt => $composableBuilder(
    column: $table.imageAlt,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get category => $composableBuilder(
    column: $table.category,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get stockLabel => $composableBuilder(
    column: $table.stockLabel,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get position => $composableBuilder(
    column: $table.position,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<DateTime> get fetchedAt => $composableBuilder(
    column: $table.fetchedAt,
    builder: (column) => ColumnFilters(column),
  );
}

class $$SavedProductsTableOrderingComposer
    extends Composer<_$LocalDatabase, $SavedProductsTable> {
  $$SavedProductsTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<int> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get name => $composableBuilder(
    column: $table.name,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get priceCents => $composableBuilder(
    column: $table.priceCents,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<bool> get onSale => $composableBuilder(
    column: $table.onSale,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get image => $composableBuilder(
    column: $table.image,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get imageAlt => $composableBuilder(
    column: $table.imageAlt,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get category => $composableBuilder(
    column: $table.category,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get stockLabel => $composableBuilder(
    column: $table.stockLabel,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get position => $composableBuilder(
    column: $table.position,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<DateTime> get fetchedAt => $composableBuilder(
    column: $table.fetchedAt,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$SavedProductsTableAnnotationComposer
    extends Composer<_$LocalDatabase, $SavedProductsTable> {
  $$SavedProductsTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<int> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get name =>
      $composableBuilder(column: $table.name, builder: (column) => column);

  GeneratedColumn<int> get priceCents => $composableBuilder(
    column: $table.priceCents,
    builder: (column) => column,
  );

  GeneratedColumn<bool> get onSale =>
      $composableBuilder(column: $table.onSale, builder: (column) => column);

  GeneratedColumn<String> get image =>
      $composableBuilder(column: $table.image, builder: (column) => column);

  GeneratedColumn<String> get imageAlt =>
      $composableBuilder(column: $table.imageAlt, builder: (column) => column);

  GeneratedColumn<String> get category =>
      $composableBuilder(column: $table.category, builder: (column) => column);

  GeneratedColumn<String> get stockLabel => $composableBuilder(
    column: $table.stockLabel,
    builder: (column) => column,
  );

  GeneratedColumn<int> get position =>
      $composableBuilder(column: $table.position, builder: (column) => column);

  GeneratedColumn<DateTime> get fetchedAt =>
      $composableBuilder(column: $table.fetchedAt, builder: (column) => column);
}

class $$SavedProductsTableTableManager
    extends
        RootTableManager<
          _$LocalDatabase,
          $SavedProductsTable,
          SavedProduct,
          $$SavedProductsTableFilterComposer,
          $$SavedProductsTableOrderingComposer,
          $$SavedProductsTableAnnotationComposer,
          $$SavedProductsTableCreateCompanionBuilder,
          $$SavedProductsTableUpdateCompanionBuilder,
          (
            SavedProduct,
            BaseReferences<_$LocalDatabase, $SavedProductsTable, SavedProduct>,
          ),
          SavedProduct,
          PrefetchHooks Function()
        > {
  $$SavedProductsTableTableManager(
    _$LocalDatabase db,
    $SavedProductsTable table,
  ) : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$SavedProductsTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$SavedProductsTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$SavedProductsTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<int> id = const Value.absent(),
                Value<String> name = const Value.absent(),
                Value<int> priceCents = const Value.absent(),
                Value<bool> onSale = const Value.absent(),
                Value<String?> image = const Value.absent(),
                Value<String?> imageAlt = const Value.absent(),
                Value<String> category = const Value.absent(),
                Value<String?> stockLabel = const Value.absent(),
                Value<int> position = const Value.absent(),
                Value<DateTime> fetchedAt = const Value.absent(),
              }) => SavedProductsCompanion(
                id: id,
                name: name,
                priceCents: priceCents,
                onSale: onSale,
                image: image,
                imageAlt: imageAlt,
                category: category,
                stockLabel: stockLabel,
                position: position,
                fetchedAt: fetchedAt,
              ),
          createCompanionCallback:
              ({
                Value<int> id = const Value.absent(),
                required String name,
                required int priceCents,
                required bool onSale,
                Value<String?> image = const Value.absent(),
                Value<String?> imageAlt = const Value.absent(),
                required String category,
                Value<String?> stockLabel = const Value.absent(),
                required int position,
                required DateTime fetchedAt,
              }) => SavedProductsCompanion.insert(
                id: id,
                name: name,
                priceCents: priceCents,
                onSale: onSale,
                image: image,
                imageAlt: imageAlt,
                category: category,
                stockLabel: stockLabel,
                position: position,
                fetchedAt: fetchedAt,
              ),
          withReferenceMapper: (p0) => p0
              .map(
                (e) => (
                  e.readTable<$SavedProductsTable, SavedProduct>(table),
                  BaseReferences<
                    _$LocalDatabase,
                    $SavedProductsTable,
                    SavedProduct
                  >(db, table, e),
                ),
              )
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$SavedProductsTableProcessedTableManager =
    ProcessedTableManager<
      _$LocalDatabase,
      $SavedProductsTable,
      SavedProduct,
      $$SavedProductsTableFilterComposer,
      $$SavedProductsTableOrderingComposer,
      $$SavedProductsTableAnnotationComposer,
      $$SavedProductsTableCreateCompanionBuilder,
      $$SavedProductsTableUpdateCompanionBuilder,
      (
        SavedProduct,
        BaseReferences<_$LocalDatabase, $SavedProductsTable, SavedProduct>,
      ),
      SavedProduct,
      PrefetchHooks Function()
    >;
typedef $$CartOutboxTableCreateCompanionBuilder = CartOutboxCompanion Function({
  Value<int> id,
  required int productId,
  required int quantity,
});
typedef $$CartOutboxTableUpdateCompanionBuilder = CartOutboxCompanion Function({
  Value<int> id,
  Value<int> productId,
  Value<int> quantity,
});

class $$CartOutboxTableFilterComposer
    extends Composer<_$LocalDatabase, $CartOutboxTable> {
  $$CartOutboxTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<int> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get productId => $composableBuilder(
    column: $table.productId,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get quantity => $composableBuilder(
    column: $table.quantity,
    builder: (column) => ColumnFilters(column),
  );
}

class $$CartOutboxTableOrderingComposer
    extends Composer<_$LocalDatabase, $CartOutboxTable> {
  $$CartOutboxTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<int> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get productId => $composableBuilder(
    column: $table.productId,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get quantity => $composableBuilder(
    column: $table.quantity,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$CartOutboxTableAnnotationComposer
    extends Composer<_$LocalDatabase, $CartOutboxTable> {
  $$CartOutboxTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<int> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<int> get productId =>
      $composableBuilder(column: $table.productId, builder: (column) => column);

  GeneratedColumn<int> get quantity =>
      $composableBuilder(column: $table.quantity, builder: (column) => column);
}

class $$CartOutboxTableTableManager
    extends
        RootTableManager<
          _$LocalDatabase,
          $CartOutboxTable,
          CartOutboxData,
          $$CartOutboxTableFilterComposer,
          $$CartOutboxTableOrderingComposer,
          $$CartOutboxTableAnnotationComposer,
          $$CartOutboxTableCreateCompanionBuilder,
          $$CartOutboxTableUpdateCompanionBuilder,
          (
            CartOutboxData,
            BaseReferences<_$LocalDatabase, $CartOutboxTable, CartOutboxData>,
          ),
          CartOutboxData,
          PrefetchHooks Function()
        > {
  $$CartOutboxTableTableManager(_$LocalDatabase db, $CartOutboxTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$CartOutboxTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$CartOutboxTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$CartOutboxTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<int> id = const Value.absent(),
                Value<int> productId = const Value.absent(),
                Value<int> quantity = const Value.absent(),
              }) => CartOutboxCompanion(
                id: id,
                productId: productId,
                quantity: quantity,
              ),
          createCompanionCallback:
              ({
                Value<int> id = const Value.absent(),
                required int productId,
                required int quantity,
              }) => CartOutboxCompanion.insert(
                id: id,
                productId: productId,
                quantity: quantity,
              ),
          withReferenceMapper: (p0) => p0
              .map(
                (e) => (
                  e.readTable<$CartOutboxTable, CartOutboxData>(table),
                  BaseReferences<
                    _$LocalDatabase,
                    $CartOutboxTable,
                    CartOutboxData
                  >(db, table, e),
                ),
              )
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$CartOutboxTableProcessedTableManager =
    ProcessedTableManager<
      _$LocalDatabase,
      $CartOutboxTable,
      CartOutboxData,
      $$CartOutboxTableFilterComposer,
      $$CartOutboxTableOrderingComposer,
      $$CartOutboxTableAnnotationComposer,
      $$CartOutboxTableCreateCompanionBuilder,
      $$CartOutboxTableUpdateCompanionBuilder,
      (
        CartOutboxData,
        BaseReferences<_$LocalDatabase, $CartOutboxTable, CartOutboxData>,
      ),
      CartOutboxData,
      PrefetchHooks Function()
    >;
typedef $$AlertOutboxTableCreateCompanionBuilder =
    AlertOutboxCompanion Function({Value<int> productId});
typedef $$AlertOutboxTableUpdateCompanionBuilder =
    AlertOutboxCompanion Function({Value<int> productId});

class $$AlertOutboxTableFilterComposer
    extends Composer<_$LocalDatabase, $AlertOutboxTable> {
  $$AlertOutboxTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<int> get productId => $composableBuilder(
    column: $table.productId,
    builder: (column) => ColumnFilters(column),
  );
}

class $$AlertOutboxTableOrderingComposer
    extends Composer<_$LocalDatabase, $AlertOutboxTable> {
  $$AlertOutboxTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<int> get productId => $composableBuilder(
    column: $table.productId,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$AlertOutboxTableAnnotationComposer
    extends Composer<_$LocalDatabase, $AlertOutboxTable> {
  $$AlertOutboxTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<int> get productId =>
      $composableBuilder(column: $table.productId, builder: (column) => column);
}

class $$AlertOutboxTableTableManager
    extends
        RootTableManager<
          _$LocalDatabase,
          $AlertOutboxTable,
          AlertOutboxData,
          $$AlertOutboxTableFilterComposer,
          $$AlertOutboxTableOrderingComposer,
          $$AlertOutboxTableAnnotationComposer,
          $$AlertOutboxTableCreateCompanionBuilder,
          $$AlertOutboxTableUpdateCompanionBuilder,
          (
            AlertOutboxData,
            BaseReferences<_$LocalDatabase, $AlertOutboxTable, AlertOutboxData>,
          ),
          AlertOutboxData,
          PrefetchHooks Function()
        > {
  $$AlertOutboxTableTableManager(_$LocalDatabase db, $AlertOutboxTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$AlertOutboxTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$AlertOutboxTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$AlertOutboxTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback: ({
            Value<int> productId = const Value.absent(),
          }) => AlertOutboxCompanion(productId: productId),
          createCompanionCallback: ({
            Value<int> productId = const Value.absent(),
          }) => AlertOutboxCompanion.insert(productId: productId),
          withReferenceMapper: (p0) => p0
              .map(
                (e) => (
                  e.readTable<$AlertOutboxTable, AlertOutboxData>(table),
                  BaseReferences<
                    _$LocalDatabase,
                    $AlertOutboxTable,
                    AlertOutboxData
                  >(db, table, e),
                ),
              )
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$AlertOutboxTableProcessedTableManager =
    ProcessedTableManager<
      _$LocalDatabase,
      $AlertOutboxTable,
      AlertOutboxData,
      $$AlertOutboxTableFilterComposer,
      $$AlertOutboxTableOrderingComposer,
      $$AlertOutboxTableAnnotationComposer,
      $$AlertOutboxTableCreateCompanionBuilder,
      $$AlertOutboxTableUpdateCompanionBuilder,
      (
        AlertOutboxData,
        BaseReferences<_$LocalDatabase, $AlertOutboxTable, AlertOutboxData>,
      ),
      AlertOutboxData,
      PrefetchHooks Function()
    >;

class $LocalDatabaseManager {
  final _$LocalDatabase _db;
  $LocalDatabaseManager(this._db);
  $$SavedProductsTableTableManager get savedProducts =>
      $$SavedProductsTableTableManager(_db, _db.savedProducts);
  $$CartOutboxTableTableManager get cartOutbox =>
      $$CartOutboxTableTableManager(_db, _db.cartOutbox);
  $$AlertOutboxTableTableManager get alertOutbox =>
      $$AlertOutboxTableTableManager(_db, _db.alertOutbox);
}

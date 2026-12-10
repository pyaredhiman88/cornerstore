import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/address.dart';
import '../models/checkout.dart';
import '../services/api_client.dart';

final reviewProvider = FutureProvider.autoDispose((ref) async {
  final body = await apiClient.get('/api/v1/checkout');
  return Review.fromJson(body as Map<String, dynamic>);
});

final addressesProvider = FutureProvider.autoDispose((ref) async {
  final body = await apiClient.get('/api/v1/me/addresses') as List;
  return [
    for (final address in body)
      Address.fromJson(address as Map<String, dynamic>),
  ];
});

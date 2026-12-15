import 'dart:async';
import 'dart:developer';

import 'package:firebase_messaging/firebase_messaging.dart';

import '../router.dart';
import 'api_client.dart';

// Notifications for this phone: permission, its address, and what a tap opens
class Push {
  final _messaging = FirebaseMessaging.instance;
  StreamSubscription<String>? _registered;
  String? _id;

  // no question at start up: a phone that already said yes registers
  Future<void> start() async {
    if (await status() == AuthorizationStatus.authorized) await register();
  }

  // what the system says now: not asked yet, allowed, or denied
  Future<AuthorizationStatus> status() async =>
      (await _messaging.getNotificationSettings()).authorizationStatus;

  // the system's box, only after the customer said yes to our own panel
  Future<void> ask() async {
    final settings = await _messaging.requestPermission();
    if (settings.authorizationStatus == AuthorizationStatus.authorized) {
      await register();
    }
  }

  Future<void> register() async {
    // Firebase answers with this phone's installation id, now and whenever it changes
    _registered ??= _messaging.onRegistered.listen(_save);
    await _messaging.register();
  }

  // signing out: our server forgets this phone for this customer
  Future<void> stop() async {
    final id = _id;
    if (id == null) return;
    try {
      await apiClient.delete('/api/v1/me/devices/${Uri.encodeComponent(id)}');
    } on ApiException catch (e) {
      log('not removed: $e');
    }
  }

  StreamSubscription<RemoteMessage>? _taps;
  StreamSubscription<RemoteMessage>? _inFront;

  void Function()? _stockBack;

  // a tap on a notification: the app was in the background, or closed
  Future<void> listenForTaps(
    void Function(int orderId) changed, {
    required void Function() stockBack,
  }) async {
    _stockBack = stockBack;
    _taps ??= FirebaseMessaging.onMessageOpenedApp.listen(_open);
    // the app's open: the system shows nothing, so we reload that order ourselves
    _inFront ??= FirebaseMessaging.onMessage.listen((message) {
      final id = int.tryParse(message.data['orderId'] ?? '');
      if (id != null) changed(id);
      if (message.data['type'] == 'stock.back') stockBack();
    });
    final first = await _messaging.getInitialMessage();
    if (first != null) _open(first);
  }

  void _open(RemoteMessage message) {
    final id = int.tryParse(message.data['orderId'] ?? '');
    // only an id: the order screen loads the order from our API, as this customer
    if (message.data['type'] == 'order.status' && id != null) {
      router.go('/orders/$id');
    }
    // back in stock: what the phone saved says sold out, so it asks again. Then the link, the website's own path:
    // the router checks it, like any link
    if (message.data['type'] == 'stock.back') _stockBack?.call();
    final link = message.data['link'];
    if (message.data['type'] == 'stock.back' &&
        link != null &&
        link.startsWith('/products/')) {
      router.go(link);
    }
  }

  // the id goes to our server, which keeps it next to this customer
  Future<void> _save(String id) async {
    _id = id;
    try {
      await apiClient.post('/api/v1/me/devices', {
        'token': id,
        'platform': 'android',
      });
    } on ApiException catch (e) {
      log('not saved: $e');
    }
  }
}

final push = Push();

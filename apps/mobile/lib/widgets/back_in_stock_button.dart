import 'dart:async';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../data/alert_outbox.dart';
import '../models/product.dart';
import '../providers/auth_provider.dart';
import '../providers/products_provider.dart';
import '../services/api_client.dart';
import '../services/push.dart';

enum _Alert { loading, none, waiting, requested }

// Sold out: "Tell me when it's back". The best moment to ask for notifications: the customer just said they want one
class BackInStockButton extends ConsumerStatefulWidget {
  const BackInStockButton({super.key, required this.product});

  final Product product;

  @override
  ConsumerState<BackInStockButton> createState() => _BackInStockButtonState();
}

class _BackInStockButtonState extends ConsumerState<BackInStockButton> {
  _Alert _alert = _Alert.loading;
  bool _busy = false;

  String get _path => '/api/v1/stock-alerts/${widget.product.id}';

  StreamSubscription<bool>? _sent;

  @override
  void initState() {
    super.initState();
    _load();
    // the outbox sent it: ask the server what it has now
    _sent = alertsOutbox.watch(widget.product.id).listen((waiting) {
      if (!waiting && _alert == _Alert.waiting) _load();
    });
  }

  @override
  void dispose() {
    _sent?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    var alert = _Alert.none;
    if (await alertsOutbox.has(widget.product.id)) {
      alert = _Alert.waiting;
    } else if (ref.read(authProvider).value != null) {
      try {
        final body = await apiClient.get(_path) as Map<String, dynamic>;
        if (body['requested'] == true) alert = _Alert.requested;
      } on ApiException {
        // no signal: show the button; a tap goes to the outbox
      }
    }
    if (mounted) setState(() => _alert = alert);
  }

  Future<void> _tap() async {
    // two quick taps: one request
    if (_busy) return;
    if (ref.read(authProvider).value == null) {
      context.push('/login?from=/product/${widget.product.id}');
      return;
    }
    setState(() => _busy = true);
    try {
      if (!await _allowed()) return;
      await _request();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  // Our own question first, then the system's box, only after a yes (the two-step ask)
  Future<bool> _allowed() async {
    final messenger = ScaffoldMessenger.of(context);
    var status = await push.status();
    if (status == AuthorizationStatus.notDetermined && mounted) {
      final yes = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: Text('Tell you when it’s back?'),
          content: Text(
            'We’ll send one notification, the moment it’s back in stock. '
            'Nothing else.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: Text('Not now'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: Text('Yes, notify me'),
            ),
          ],
        ),
      );
      if (yes != true) return false;
      await push.ask();
      status = await push.status();
    }
    if (status != AuthorizationStatus.authorized) {
      // they said no to the system: we can't send it, so we don't pretend we will
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            'Notifications are off for Cornerstore. You can turn them on in Settings.',
          ),
        ),
      );
      return false;
    }
    return true;
  }

  Future<void> _request() async {
    try {
      await apiClient.put(_path, {});
      setState(() => _alert = _Alert.requested);
    } on ApiException catch (e) {
      if (e.status == null) {
        // no signal: into the outbox, sent when the signal's back
        await alertsOutbox.add(widget.product.id);
        setState(() => _alert = _Alert.waiting);
      } else if (e.status == 409) {
        // it came back while the screen was open
        ref.invalidate(productProvider(widget.product.id));
      } else if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
  }

  Future<void> _cancel() async {
    await alertsOutbox.remove(widget.product.id);
    try {
      await apiClient.delete(_path);
    } on ApiException {
      // no signal: the server keeps the request; it's sent once at most, and it's cancelled next time
    }
    if (mounted) setState(() => _alert = _Alert.none);
  }

  @override
  Widget build(BuildContext context) {
    switch (_alert) {
      case _Alert.loading:
        return FilledButton(onPressed: null, child: Text('Out of stock'));
      case _Alert.none:
        return FilledButton.icon(
          onPressed: _busy ? null : _tap,
          icon: Icon(Icons.notifications_outlined),
          label: Text('Tell me when it’s back'),
        );
      case _Alert.waiting:
      case _Alert.requested:
        return Row(
          children: [
            Icon(
              _alert == _Alert.waiting
                  ? Icons.cloud_upload_outlined
                  : Icons.notifications_active_outlined,
            ),
            SizedBox(width: 8),
            Expanded(
              child: Text(
                _alert == _Alert.waiting
                    ? 'We’ll ask when you’re back online'
                    : 'We’ll tell you when it’s back',
              ),
            ),
            TextButton(onPressed: _cancel, child: Text('Cancel')),
          ],
        );
    }
  }
}

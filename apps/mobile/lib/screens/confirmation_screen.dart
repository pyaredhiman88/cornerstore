import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../services/api_client.dart';
import '../theme/theme.dart';
import '../widgets/notify_panel.dart';

// Only the order id, from the route: the app may have been closed while the customer paid.
// The server says whether it's paid. It hears that from the payment provider, never from the app.
class ConfirmationScreen extends StatefulWidget {
  const ConfirmationScreen({super.key, required this.orderId});

  final int orderId;

  @override
  State<ConfirmationScreen> createState() => _ConfirmationScreenState();
}

class _ConfirmationScreenState extends State<ConfirmationScreen> {
  Timer? _timer;
  String? _status;
  int _checks = 0;
  // the customer may still be typing a card number: two minutes of checks (60 × 2 s)
  static const _maxChecks = 60;

  @override
  void initState() {
    super.initState();
    _check();
    _timer = Timer.periodic(Duration(seconds: 2), (_) => _check());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _check() async {
    _checks++;
    try {
      final order = await apiClient.get('/api/v1/orders/${widget.orderId}');
      if (!mounted) return;
      setState(() => _status = order['status'] as String);
    } on ApiException {
      // keep the last answer; the next check may get through
    }
    if (_status != 'pending' || _checks >= _maxChecks) _timer?.cancel();
  }

  @override
  Widget build(BuildContext context) {
    final paid = _status == 'paid';
    final gaveUp = !paid && _checks >= _maxChecks;
    return Scaffold(
      appBar: AppBar(title: Text('Order ${widget.orderId}')),
      body: Center(
        child: Padding(
          padding: EdgeInsets.all(space4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (paid)
                Icon(Icons.check_circle_outline, size: 64, color: brand)
              else if (!gaveUp)
                CircularProgressIndicator(),
              SizedBox(height: space4),
              Text(
                paid
                    ? 'Payment received'
                    : gaveUp
                    ? 'We haven’t heard from the payment provider yet. Your orders page will update.'
                    : 'We’re confirming your payment…',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              SizedBox(height: space4),
              TextButton(
                onPressed: () => context.go('/orders'),
                child: Text('Your orders'),
              ),
              // the moment they want to hear from us: we ask now
              if (paid) ...[SizedBox(height: space5), NotifyPanel()],
            ],
          ),
        ),
      ),
    );
  }
}

import 'package:app_settings/app_settings.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:material_ui/material_ui.dart';

import '../services/api_client.dart';
import '../services/push.dart';
import '../theme/theme.dart';
import '../widgets/state_views.dart';

// Two switches, kept on the server; and the system's own answer, which only the customer can change
class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen>
    with WidgetsBindingObserver {
  Map<String, dynamic>? _switches;
  AuthorizationStatus? _status;
  Object? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  // back from the phone's settings: the answer may have changed
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _checkSystem();
  }

  Future<void> _checkSystem() async {
    final status = await push.status();
    if (status == AuthorizationStatus.authorized) await push.register();
    if (mounted) setState(() => _status = status);
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final switches = await apiClient.get('/api/v1/me/notifications');
      await _checkSystem();
      if (mounted) setState(() => _switches = switches);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _set(String key, bool value) async {
    final before = _switches![key];
    setState(() => _switches![key] = value);
    try {
      final saved = await apiClient.patch('/api/v1/me/notifications', {
        key: value,
      });
      if (mounted) setState(() => _switches = saved);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _switches![key] = before);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final switches = _switches;
    final denied =
        _status == AuthorizationStatus.denied ||
        _status == AuthorizationStatus.deniedPermanently;
    return Scaffold(
      appBar: AppBar(title: Text('Notifications')),
      body: _error != null
          ? ErrorView(error: _error!, onRetry: _load)
          : switches == null
          ? LoadingView()
          : ListView(
              padding: EdgeInsets.symmetric(vertical: space4),
              children: [
                // the system said no: only the customer can change that, in the phone's settings
                if (denied)
                  ListTile(
                    leading: Icon(Icons.notifications_off_outlined),
                    title: Text(
                      'Notifications are switched off for Cornerstore',
                    ),
                    subtitle: TextButton(
                      style: TextButton.styleFrom(
                        padding: EdgeInsets.zero,
                        alignment: Alignment.centerLeft,
                      ),
                      onPressed: () => AppSettings.openAppSettings(
                        type: AppSettingsType.notification,
                      ),
                      child: Text('Open settings'),
                    ),
                  ),
                SwitchListTile(
                  title: Text('Order updates'),
                  subtitle: Text('Shipped, delivered, a problem with payment'),
                  value: switches['orderUpdates'] as bool,
                  onChanged: (on) => _set('orderUpdates', on),
                ),
                SwitchListTile(
                  title: Text('Offers and news'),
                  subtitle: Text('A sale, a new product'),
                  value: switches['offers'] as bool,
                  onChanged: (on) => _set('offers', on),
                ),
              ],
            ),
    );
  }
}

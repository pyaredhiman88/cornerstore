import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:material_ui/material_ui.dart';

import '../services/push.dart';
import '../theme/theme.dart';

// Our own question first, when the customer wants the answer. The system's box comes only after a yes.
class NotifyPanel extends StatefulWidget {
  const NotifyPanel({super.key});

  @override
  State<NotifyPanel> createState() => _NotifyPanelState();
}

class _NotifyPanelState extends State<NotifyPanel> {
  bool _show = false;

  @override
  void initState() {
    super.initState();
    _check();
  }

  Future<void> _check() async {
    final status = await push.status();
    if (!mounted) return;
    switch (status) {
      // not asked yet: our panel
      case AuthorizationStatus.notDetermined:
        setState(() => _show = true);
      // already allowed: nothing to show, just make sure this phone's registered
      case AuthorizationStatus.authorized:
        await push.register();
      // denied: we don't nag
      default:
        break;
    }
  }

  Future<void> _yes() async {
    setState(() => _show = false);
    await push.ask();
  }

  @override
  Widget build(BuildContext context) {
    if (!_show) return SizedBox.shrink();
    return Card(
      child: Padding(
        padding: EdgeInsets.all(space4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Want to know the moment your order ships?',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            SizedBox(height: space2),
            Text('We’ll send one notification per update. Nothing else.'),
            SizedBox(height: space4),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                TextButton(
                  onPressed: () => setState(() => _show = false),
                  child: Text('Not now'),
                ),
                SizedBox(width: space2),
                FilledButton(onPressed: _yes, child: Text('Yes, notify me')),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

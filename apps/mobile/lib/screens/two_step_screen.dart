import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../providers/auth_provider.dart';
import '../services/api_client.dart';
import '../theme/theme.dart';

class TwoStepScreen extends ConsumerStatefulWidget {
  const TwoStepScreen({super.key, required this.pending, this.from});

  final String pending;
  final String? from;

  @override
  ConsumerState<TwoStepScreen> createState() => _TwoStepScreenState();
}

class _TwoStepScreenState extends ConsumerState<TwoStepScreen> {
  final _formKey = GlobalKey<FormState>();
  final _code = TextEditingController();
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _verify() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await ref
          .read(authProvider.notifier)
          .verifyCode(widget.pending, _code.text);
    } on ApiException catch (e) {
      setState(() {
        _sending = false;
        _error = e.message;
      });
      return;
    }
    if (!mounted) return;
    context.go(widget.from ?? '/account');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Two step sign in')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: EdgeInsets.all(space4),
          children: [
            Text('Enter the six digit code from your authenticator app.'),
            if (_error != null)
              Text(
                _error!,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            TextFormField(
              controller: _code,
              decoration: InputDecoration(labelText: 'Code'),
              keyboardType: TextInputType.number,
              maxLength: 6,
              autofocus: true,
              autofillHints: [AutofillHints.oneTimeCode],
              textInputAction: TextInputAction.done,
              onFieldSubmitted: (_) => _verify(),
              validator: (value) => RegExp(r'^\d{6}$').hasMatch(value ?? '')
                  ? null
                  : 'Six digits',
            ),
            SizedBox(height: space4),
            FilledButton(
              onPressed: _sending ? null : _verify,
              child: Text('Verify'),
            ),
          ],
        ),
      ),
    );
  }
}

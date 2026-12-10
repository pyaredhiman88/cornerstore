import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../providers/auth_provider.dart';
import '../services/api_client.dart';
import '../theme/theme.dart';
import '../validators.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key, this.from});

  final String? from;

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _hidden = true;
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _signIn() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    final String? pending;
    try {
      pending = await ref
          .read(authProvider.notifier)
          .login(_email.text, _password.text);
    } on ApiException catch (e) {
      setState(() {
        _sending = false;
        _error = e.message;
      });
      return;
    }
    if (!mounted) return;
    if (pending != null) {
      setState(() => _sending = false);
      final from = widget.from == null ? '' : '?from=${widget.from}';
      context.push('/login/code$from', extra: pending);
      return;
    }
    context.go(widget.from ?? '/account');
  }

  // Google's real page in the phone's browser; it comes back through cornerstore://app/signed-in
  Future<void> _google() async {
    await launchUrl(
      Uri.parse('${ApiClient.baseUrl}/api/v1/auth/google?app=1'),
      mode: LaunchMode.inAppBrowserView,
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Sign in')),
      body: Form(
        key: _formKey,
        autovalidateMode: AutovalidateMode.onUserInteraction,
        child: ListView(
          padding: EdgeInsets.all(space4),
          children: [
            if (_error != null)
              Text(
                _error!,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            TextFormField(
              controller: _email,
              decoration: InputDecoration(labelText: 'Email'),
              keyboardType: TextInputType.emailAddress,
              autocorrect: false,
              textInputAction: TextInputAction.next,
              autofillHints: [AutofillHints.email],
              validator: validEmail,
            ),
            TextFormField(
              controller: _password,
              decoration: InputDecoration(
                labelText: 'Password',
                suffixIcon: IconButton(
                  tooltip: _hidden ? 'Show password' : 'Hide password',
                  icon: Icon(_hidden ? Icons.visibility : Icons.visibility_off),
                  onPressed: () => setState(() => _hidden = !_hidden),
                ),
              ),
              obscureText: _hidden,
              textInputAction: TextInputAction.done,
              autofillHints: [AutofillHints.password],
              onFieldSubmitted: (_) => _signIn(),
              validator: (value) => requiredText(value, 'Enter your password'),
            ),
            SizedBox(height: space5),
            FilledButton(
              onPressed: _sending ? null : _signIn,
              child: _sending
                  ? SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : Text('Sign in'),
            ),
            OutlinedButton(
              onPressed: _google,
              child: Text('Continue with Google'),
            ),
            TextButton(
              onPressed: () => context.push('/register'),
              child: Text('New here? Create an account'),
            ),
          ],
        ),
      ),
    );
  }
}

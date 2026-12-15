import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../providers/auth_provider.dart';
import '../services/api_client.dart';
import '../theme/theme.dart';
import '../validators.dart';

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _sending = false;
  String? _error;
  String? _emailError;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _register() async {
    setState(() => _emailError = null);
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await ref
          .read(authProvider.notifier)
          .register(_name.text, _email.text, _password.text);
    } on ApiException catch (e) {
      setState(() {
        _sending = false;
        if (e.status == 409) {
          _emailError = e.message;
        } else {
          _error = e.message;
        }
      });
      return;
    }
    if (!mounted) return;
    context.go('/account');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Create account')),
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
              controller: _name,
              decoration: InputDecoration(labelText: 'Name'),
              textCapitalization: TextCapitalization.words,
              textInputAction: TextInputAction.next,
              autofillHints: [AutofillHints.name],
              validator: (value) => requiredText(value, 'Enter your name'),
            ),
            TextFormField(
              controller: _email,
              decoration: InputDecoration(labelText: 'Email'),
              forceErrorText: _emailError,
              keyboardType: TextInputType.emailAddress,
              autocorrect: false,
              textInputAction: TextInputAction.next,
              autofillHints: [AutofillHints.email],
              validator: validEmail,
            ),
            TextFormField(
              controller: _password,
              decoration: InputDecoration(labelText: 'Password'),
              obscureText: true,
              textInputAction: TextInputAction.done,
              autofillHints: [AutofillHints.newPassword],
              onFieldSubmitted: (_) => _register(),
              validator: (value) => minLength(value, 8),
            ),
            SizedBox(height: space5),
            FilledButton(
              onPressed: _sending ? null : _register,
              child: _sending
                  ? SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : Text('Create account'),
            ),
          ],
        ),
      ),
    );
  }
}

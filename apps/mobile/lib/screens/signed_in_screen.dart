import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../providers/auth_provider.dart';
import '../services/api_client.dart';

// cornerstore://app/signed-in?code=… lands here, back from Google in the browser
class SignedInScreen extends ConsumerStatefulWidget {
  const SignedInScreen({super.key, required this.code});

  final String code;

  @override
  ConsumerState<SignedInScreen> createState() => _SignedInScreenState();
}

class _SignedInScreenState extends ConsumerState<SignedInScreen> {
  String? _error;

  @override
  void initState() {
    super.initState();
    _swap();
  }

  Future<void> _swap() async {
    final String? pending;
    try {
      pending = await ref
          .read(authProvider.notifier)
          .swapGoogleCode(widget.code);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
      return;
    }
    if (!mounted) return;
    if (pending != null) {
      context.go('/login/code', extra: pending);
    } else {
      context.go('/account');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Signing in')),
      body: Center(
        child: _error == null
            ? CircularProgressIndicator()
            : Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(_error!),
                  TextButton(
                    onPressed: () => context.go('/login'),
                    child: Text('Back to sign in'),
                  ),
                ],
              ),
      ),
    );
  }
}

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/user.dart';
import '../services/api_client.dart';
import '../services/push.dart';
import '../services/token_store.dart';

class AuthNotifier extends AsyncNotifier<User?> {
  @override
  Future<User?> build() async {
    // the server said our token's no good: nothing to tell it, just forget it
    apiClient.onSignedOut = _signedOut;
    final token = await tokenStore.load();
    if (token == null) return null;
    apiClient.token = token;
    try {
      final body = await apiClient.get('/api/v1/me');
      return User.fromJson(body as Map<String, dynamic>);
    } on ApiException {
      // a 401 has already signed us out (onSignedOut); no connection: try again next start
      return null;
    }
  }

  // Two step on: the password is only step one. Returns the pending token, or null when signed in
  Future<String?> login(String email, String password) async {
    final body = await apiClient.post('/api/v1/auth/login', {
      'email': email,
      'password': password,
    });
    if (body['twoStep'] == true) return body['pending'] as String;
    await _signIn(body);
    return null;
  }

  // Step two: the pending token, and the six digits from the authenticator app
  Future<void> verifyCode(String pending, String code) async {
    final body = await apiClient.post('/api/v1/auth/two-step/verify', {
      'pending': pending,
      'code': code,
    });
    await _signIn(body);
  }

  // Back from Google: the one-time code becomes a session (or step one, with two step on)
  Future<String?> swapGoogleCode(String code) async {
    final body = await apiClient.post('/api/v1/auth/google/app', {
      'code': code,
    });
    if (body['twoStep'] == true) return body['pending'] as String;
    await _signIn(body);
    return null;
  }

  Future<void> register(String name, String email, String password) async {
    final body = await apiClient.post('/api/v1/auth/register', {
      'name': name,
      'email': email,
      'password': password,
    });
    await _signIn(body);
  }

  Future<void> _signIn(dynamic body) async {
    final token = body['token'] as String;
    apiClient.token = token;
    await tokenStore.save(token);
    state = AsyncData(User.fromJson(body as Map<String, dynamic>));
  }

  // PATCH /api/v1/me, then the new user everywhere: the greeting changes on every screen
  Future<void> rename(String name) async {
    final body = await apiClient.patch('/api/v1/me', {'name': name});
    state = AsyncData(User.fromJson(body as Map<String, dynamic>));
  }

  Future<void> logout() async {
    // before the saved login goes: this phone stops getting this customer's notifications
    await push.stop();
    await _signedOut();
  }

  Future<void> _signedOut() async {
    await _forget();
    state = AsyncData(null);
  }

  Future<void> _forget() async {
    apiClient.token = null;
    await tokenStore.clear();
  }
}

final authProvider = AsyncNotifierProvider(AuthNotifier.new);

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

// The token lives in the phone's secure store (Keychain, Keystore).
// The rest of the app uses this class, never the package.
class TokenStore {
  static const _key = 'token';
  final _storage = FlutterSecureStorage();

  Future<void> save(String token) => _storage.write(key: _key, value: token);

  Future<String?> load() => _storage.read(key: _key);

  Future<void> clear() => _storage.delete(key: _key);
}

final tokenStore = TokenStore();

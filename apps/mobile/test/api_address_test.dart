import 'package:mobile/services/api_client.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('a release build refuses a plain HTTP address', () {
    expect(
      () => ApiClient.checkAddresses(
        release: true,
        urls: ['http://10.0.2.2:3000'],
      ),
      throwsStateError,
    );
  });

  test('a release build accepts HTTPS, and a debug build anything', () {
    ApiClient.checkAddresses(
      release: true,
      urls: ['https://api.cornerstore.example'],
    );
    ApiClient.checkAddresses(release: false, urls: ['http://10.0.2.2:3000']);
  });
}

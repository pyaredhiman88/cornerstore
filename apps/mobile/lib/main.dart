import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'providers/auth_provider.dart';
import 'providers/orders_provider.dart';
import 'providers/products_provider.dart';
import 'router.dart';
import 'services/push.dart';
import 'services/api_client.dart';
import 'theme/theme.dart';

// Riverpod retries a failed load by itself for ~40 s, spinner up; our error views have Try again
Future<void> main() async {
  // Firebase first: it reads google-services.json, through the Gradle plugin
  WidgetsFlutterBinding.ensureInitialized();
  ApiClient.checkAddresses();
  await Firebase.initializeApp();
  runApp(
    ProviderScope(retry: (retryCount, error) => null, child: CornerstoreApp()),
  );
}

class CornerstoreApp extends ConsumerWidget {
  const CornerstoreApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.listen(authProvider, (before, auth) {
      signedIn.value = auth.value != null;
      // just signed in: this phone gets a notification address, and our server keeps it
      if (auth.value != null && before?.value == null) {
        push.start();
        push.listenForTaps(
          (id) {
            ref.invalidate(orderProvider(id));
            ref.invalidate(ordersProvider);
          },
          // a product's back: every product the phone has loaded asks the server again
          stockBack: () => ref.invalidate(productProvider),
        );
      }
    });
    // at start-up, while the server says who the saved token belongs to
    if (ref.watch(authProvider).isLoading) {
      return MaterialApp(
        theme: appTheme,
        home: Scaffold(body: Center(child: CircularProgressIndicator())),
      );
    }
    return MaterialApp.router(
      title: 'Cornerstore',
      theme: appTheme,
      routerConfig: router,
    );
  }
}

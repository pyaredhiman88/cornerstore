import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'screens/account_screen.dart';
import 'screens/address_form_screen.dart';
import 'screens/cart_screen.dart';
import 'screens/checkout_screen.dart';
import 'screens/confirmation_screen.dart';
import 'screens/home_screen.dart';
import 'screens/link_screens.dart';
import 'screens/login_screen.dart';
import 'screens/notifications_screen.dart';
import 'screens/order_screen.dart';
import 'screens/orders_screen.dart';
import 'screens/product_screen.dart';
import 'screens/register_screen.dart';
import 'screens/review_screen.dart';
import 'screens/signed_in_screen.dart';
import 'screens/two_step_screen.dart';
import 'screens/wishlist_screen.dart';
import 'widgets/tab_shell.dart';

// the router runs redirect again whenever this changes (main.dart keeps it up to date)
final signedIn = ValueNotifier(false);

final router = GoRouter(
  refreshListenable: signedIn,
  // a link to a path we don't have
  errorBuilder: (context, state) => NotFoundScreen(),
  redirect: (context, state) {
    final path = state.uri.path;
    if (!signedIn.value &&
        (path.startsWith('/cart') ||
            path.startsWith('/orders') ||
            path.startsWith('/account/wishlist') ||
            path.endsWith('/review'))) {
      return '/login?from=$path';
    }
    if (signedIn.value && (path == '/login' || path == '/register')) {
      return '/';
    }
    return null;
  },
  routes: [
    GoRoute(
      path: '/login',
      builder: (context, state) =>
          LoginScreen(from: state.uri.queryParameters['from']),
      routes: [
        GoRoute(
          path: 'code',
          builder: (context, state) => TwoStepScreen(
            pending: state.extra as String? ?? '',
            from: state.uri.queryParameters['from'],
          ),
        ),
      ],
    ),
    GoRoute(path: '/register', builder: (context, state) => RegisterScreen()),
    // back from Google: cornerstore://app/signed-in?code=…
    GoRoute(
      path: '/signed-in',
      builder: (context, state) =>
          SignedInScreen(code: state.uri.queryParameters['code'] ?? ''),
    ),
    StatefulShellRoute.indexedStack(
      builder: (context, state, shell) => TabShell(shell: shell),
      branches: [
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/',
              builder: (context, state) => HomeScreen(),
              routes: [
                GoRoute(
                  // the website's address for a product, from a link
                  path: 'products/:slug',
                  builder: (context, state) =>
                      ProductLinkScreen(slug: state.pathParameters['slug']!),
                ),
                GoRoute(
                  path: 'product/:id',
                  builder: (context, state) => ProductScreen(
                    id: int.tryParse(state.pathParameters['id']!),
                  ),
                  routes: [
                    GoRoute(
                      path: 'review',
                      builder: (context, state) => ReviewScreen(
                        productId: int.parse(state.pathParameters['id']!),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/cart',
              builder: (context, state) => CartScreen(),
              routes: [
                GoRoute(
                  path: 'checkout',
                  builder: (context, state) => CheckoutScreen(),
                  routes: [
                    GoRoute(
                      path: 'address',
                      builder: (context, state) => AddressFormScreen(),
                    ),
                  ],
                ),
              ],
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/orders',
              builder: (context, state) => OrdersScreen(),
              routes: [
                GoRoute(
                  path: ':id',
                  builder: (context, state) =>
                      OrderScreen(id: int.parse(state.pathParameters['id']!)),
                ),
                // also where the payment page's cornerstore://app/orders/7/confirmation lands
                GoRoute(
                  path: ':id/confirmation',
                  builder: (context, state) => ConfirmationScreen(
                    orderId: int.parse(state.pathParameters['id']!),
                  ),
                ),
              ],
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/account',
              builder: (context, state) => AccountScreen(),
              routes: [
                GoRoute(
                  path: 'notifications',
                  builder: (context, state) => NotificationsScreen(),
                ),
                GoRoute(
                  path: 'address',
                  builder: (context, state) => AddressFormScreen(),
                ),
                GoRoute(
                  path: 'wishlist',
                  builder: (context, state) => WishlistScreen(),
                  routes: [
                    // a saved product opens in this tab, so back returns to the list
                    GoRoute(
                      path: 'product/:id',
                      builder: (context, state) => ProductScreen(
                        id: int.tryParse(state.pathParameters['id']!),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ],
        ),
      ],
    ),
  ],
);

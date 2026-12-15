import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../models/address.dart';
import '../providers/auth_provider.dart';
import '../providers/checkout_provider.dart';
import '../providers/wishlist_provider.dart';
import '../services/api_client.dart';
import '../theme/theme.dart';

class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  Future<void> _editName(
    BuildContext context,
    WidgetRef ref,
    String now,
  ) async {
    // no controller to dispose: the dialog's closing animation still draws the field
    var name = now;
    final save = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Your name'),
        content: TextFormField(
          initialValue: now,
          autofocus: true,
          autofillHints: [AutofillHints.name],
          onChanged: (value) => name = value,
          onFieldSubmitted: (_) => Navigator.pop(context, true),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text('Save'),
          ),
        ],
      ),
    );
    if (save != true || name.trim().isEmpty) return;
    try {
      await ref.read(authProvider.notifier).rename(name.trim());
    } on ApiException catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  // asks first; the server only deletes it if it belongs to the token's owner
  Future<void> _remove(BuildContext context, WidgetRef ref, Address a) async {
    final sure = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Remove this address?'),
        content: Text(a.oneLine),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text('Keep'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text('Remove'),
          ),
        ],
      ),
    );
    if (sure != true) return;
    await apiClient.delete('/api/v1/me/addresses/${a.id}');
    ref.invalidate(addressesProvider);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).value;
    if (user == null) {
      return Scaffold(
        appBar: AppBar(title: Text('Account')),
        body: ListView(
          padding: EdgeInsets.all(space4),
          children: [
            Text('Sign in to see your orders.'),
            SizedBox(height: space4),
            FilledButton(
              onPressed: () => context.go('/login'),
              child: Text('Sign in'),
            ),
            TextButton(
              onPressed: () => context.go('/register'),
              child: Text('Create account'),
            ),
          ],
        ),
      );
    }
    final addresses = ref.watch(addressesProvider).value ?? [];
    final savedCount = ref.watch(wishlistCountProvider);
    return Scaffold(
      appBar: AppBar(title: Text('Account')),
      body: ListView(
        padding: EdgeInsets.all(space4),
        children: [
          Text(
            'Hi ${user.name.split(' ').first}',
            style: Theme.of(context).textTheme.headlineSmall,
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(user.name),
            subtitle: Text(user.email),
            trailing: TextButton(
              onPressed: () => _editName(context, ref, user.name),
              child: Text('Edit name'),
            ),
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(Icons.favorite_border),
            title: Text('Saved for later'),
            subtitle: savedCount == 0
                ? null
                : Text(savedCount == 1 ? '1 product' : '$savedCount products'),
            trailing: Icon(Icons.chevron_right),
            onTap: () => context.push('/account/wishlist'),
          ),
          SizedBox(height: space4),
          Text('Addresses', style: Theme.of(context).textTheme.titleMedium),
          for (final a in addresses)
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(a.fullName),
              subtitle: Text(a.oneLine),
              trailing: IconButton(
                tooltip: 'Remove address',
                icon: Icon(Icons.delete_outline),
                onPressed: () => _remove(context, ref, a),
              ),
            ),
          // the same form as checkout: one form, two entry points
          TextButton.icon(
            onPressed: () async {
              await context.push('/account/address');
              ref.invalidate(addressesProvider);
            },
            icon: Icon(Icons.add),
            label: Text('Add an address'),
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(Icons.notifications_none),
            title: Text('Notifications'),
            trailing: Icon(Icons.chevron_right),
            onTap: () => context.push('/account/notifications'),
          ),
          SizedBox(height: space5),
          OutlinedButton(
            onPressed: () => ref.read(authProvider.notifier).logout(),
            child: Text('Sign out'),
          ),
        ],
      ),
    );
  }
}

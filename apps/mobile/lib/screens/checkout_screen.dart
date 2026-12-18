import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models/address.dart';
import '../models/cart.dart';
import '../models/checkout.dart';
import '../providers/cart_provider.dart';
import '../providers/checkout_provider.dart';
import '../services/api_client.dart';
import '../theme/theme.dart';

class CheckoutScreen extends ConsumerStatefulWidget {
  const CheckoutScreen({super.key});

  @override
  ConsumerState<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends ConsumerState<CheckoutScreen> {
  int? _addressId;
  bool _placing = false;

  Future<void> _addAddress() async {
    final added = await context.push<Address>('/cart/checkout/address');
    if (added == null) return;
    ref.invalidate(addressesProvider);
    setState(() => _addressId = added.id);
  }

  // Two things only: which address, and the total the customer saw
  Future<void> _placeOrder(Review review) async {
    setState(() => _placing = true);
    try {
      final order = await apiClient.post('/api/v1/orders', {
        'addressId': _addressId,
        'expectedTotal': review.total,
      });
      final id = order['id'] as int;
      final pay = await apiClient.post('/api/v1/orders/$id/pay', {});
      ref.invalidate(cartProvider);
      await launchUrl(
        Uri.parse(pay['url'] as String),
        mode: LaunchMode.inAppBrowserView,
      );
      if (mounted) context.go('/orders/$id/confirmation');
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _placing = false);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
      // a price changed, or the last one sold: show the fresh review
      if (e.status == 409) ref.invalidate(reviewProvider);
    }
  }

  @override
  Widget build(BuildContext context) {
    final addresses = ref.watch(addressesProvider);
    // the chosen address, or the default one: the review (and its tax) is for that address
    final addressId =
        _addressId ??
        addresses.value?.where((a) => a.isDefault).map((a) => a.id).firstOrNull;
    final review = ref.watch(reviewProvider(addressId));
    return Scaffold(
      appBar: AppBar(title: Text('Checkout')),
      body: switch ((review, addresses)) {
        (AsyncData(value: final review), AsyncData(value: final addresses)) =>
          _body(review, addresses),
        (AsyncError(), _) || (_, AsyncError()) => Center(
          child: FilledButton(
            onPressed: () {
              ref.invalidate(reviewProvider);
              ref.invalidate(addressesProvider);
            },
            child: Text('Try again'),
          ),
        ),
        _ => Center(child: CircularProgressIndicator()),
      },
    );
  }

  Widget _body(Review review, List<Address> addresses) {
    _addressId ??= addresses
        .where((a) => a.isDefault)
        .map((a) => a.id)
        .firstOrNull;
    final why = !review.canCheckout
        ? 'Fix the items marked above to continue'
        : _addressId == null
        ? 'Add a delivery address to continue'
        : null;
    return ListView(
      padding: EdgeInsets.all(space4),
      children: [
        for (final line in review.lines) _line(line),
        Divider(),
        _total('Subtotal', money(review.subtotal)),
        _total(
          'Shipping',
          review.shipping == 0 ? 'Free' : money(review.shipping),
        ),
        if (review.tax != null) _total('Tax', money(review.tax!)),
        _total('Total', money(review.total)),
        SizedBox(height: space4),
        Text('Deliver to', style: Theme.of(context).textTheme.titleMedium),
        RadioGroup<int>(
          groupValue: _addressId,
          onChanged: (id) => setState(() => _addressId = id),
          child: Column(
            children: [
              for (final address in addresses)
                RadioListTile<int>(
                  value: address.id,
                  title: Text(address.fullName),
                  subtitle: Text(address.oneLine),
                ),
            ],
          ),
        ),
        TextButton.icon(
          onPressed: _addAddress,
          icon: Icon(Icons.add),
          label: Text('Add an address'),
        ),
        SizedBox(height: space4),
        if (why != null) Text(why, textAlign: TextAlign.center),
        FilledButton(
          onPressed: why == null && !_placing
              ? () => _placeOrder(review)
              : null,
          child: _placing
              ? SizedBox.square(
                  dimension: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : Text('Place order'),
        ),
      ],
    );
  }

  Widget _line(ReviewLine line) {
    final problem = line.problem;
    final cart = ref.read(cartProvider.notifier);
    return ListTile(
      title: Text('${line.quantity} × ${line.name}'),
      subtitle: problem == null
          ? null
          : Row(
              children: [
                Icon(
                  Icons.error_outline,
                  size: 18,
                  color: Theme.of(context).colorScheme.error,
                ),
                SizedBox(width: space2),
                Text(
                  problem,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              ],
            ),
      trailing: problem == null
          ? Text(money(line.lineTotal))
          : TextButton(
              onPressed: () async {
                if (line.stock > 0) {
                  await cart.setQuantity(line.productId, line.stock);
                } else {
                  await cart.remove(line.productId);
                }
                ref.invalidate(reviewProvider);
              },
              child: Text(line.stock > 0 ? 'Reduce' : 'Remove'),
            ),
    );
  }

  Widget _total(String label, String value) => Row(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    children: [Text(label), Text(value)],
  );
}

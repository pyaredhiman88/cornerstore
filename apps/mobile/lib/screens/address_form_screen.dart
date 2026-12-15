import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../models/address.dart';
import '../services/api_client.dart';
import '../theme/theme.dart';
import '../validators.dart';

// Pushed from checkout. On save it pops, and hands the new address back.
class AddressFormScreen extends StatefulWidget {
  const AddressFormScreen({super.key});

  @override
  State<AddressFormScreen> createState() => _AddressFormScreenState();
}

class _AddressFormScreenState extends State<AddressFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _line1 = TextEditingController();
  final _city = TextEditingController();
  final _postcode = TextEditingController();
  final _country = TextEditingController();
  bool _saving = false;

  @override
  void dispose() {
    for (final c in [_name, _line1, _city, _postcode, _country]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _saving = true);
    try {
      final body = await apiClient.post('/api/v1/me/addresses', {
        'fullName': _name.text,
        'line1': _line1.text,
        'city': _city.text,
        'postcode': _postcode.text,
        'country': _country.text,
        'isDefault': true,
      });
      if (mounted) context.pop(Address.fromJson(body as Map<String, dynamic>));
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _saving = false);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  Widget _field(
    TextEditingController controller,
    String label,
    String hint, {
    TextInputType? keyboard,
    TextInputAction action = TextInputAction.next,
  }) => Padding(
    padding: EdgeInsets.only(bottom: space4),
    child: TextFormField(
      controller: controller,
      decoration: InputDecoration(labelText: label),
      keyboardType: keyboard,
      textInputAction: action,
      autofillHints: [hint],
      validator: (value) => requiredText(value, 'Enter the $label'),
    ),
  );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('New address')),
      body: Form(
        key: _formKey,
        child: AutofillGroup(
          child: ListView(
            padding: EdgeInsets.all(space4),
            children: [
              _field(_name, 'Full name', AutofillHints.name),
              _field(
                _line1,
                'Address',
                AutofillHints.streetAddressLine1,
                keyboard: TextInputType.streetAddress,
              ),
              _field(_city, 'City', AutofillHints.addressCity),
              _field(_postcode, 'Postcode', AutofillHints.postalCode),
              _field(
                _country,
                'Country code',
                AutofillHints.countryCode,
                action: TextInputAction.done,
              ),
              FilledButton(
                onPressed: _saving ? null : _save,
                child: Text('Save address'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

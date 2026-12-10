import 'package:material_ui/material_ui.dart';

import '../theme/theme.dart';
import '../validators.dart';

class ContactForm extends StatefulWidget {
  const ContactForm({super.key});

  @override
  State<ContactForm> createState() => _ContactFormState();
}

class _ContactFormState extends State<ContactForm> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _message = TextEditingController();
  bool _sending = false;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _message.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _sending = true);
    // no server yet: pretend that sending takes two seconds
    await Future.delayed(Duration(seconds: 2));
    if (!mounted) return;
    setState(() => _sending = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Contact us')),
      body: Form(
        key: _formKey,
        autovalidateMode: AutovalidateMode.onUserInteraction,
        child: ListView(
          padding: EdgeInsets.all(space4),
          children: [
            Text('We reply within a day.'),
            SizedBox(height: space4),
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
              keyboardType: TextInputType.emailAddress,
              autocorrect: false,
              textInputAction: TextInputAction.next,
              autofillHints: [AutofillHints.email],
              validator: validEmail,
            ),
            TextFormField(
              controller: _message,
              decoration: InputDecoration(labelText: 'Message'),
              textInputAction: TextInputAction.done,
              onFieldSubmitted: (_) => _send(),
              validator: (value) => minLength(value, 10),
            ),
            SizedBox(height: space5),
            FilledButton(
              onPressed: _sending ? null : _send,
              child: _sending
                  ? SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : Text('Send'),
            ),
          ],
        ),
      ),
    );
  }
}

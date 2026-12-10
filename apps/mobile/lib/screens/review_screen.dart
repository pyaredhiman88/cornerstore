import 'dart:io';

import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

import '../services/api_client.dart';
import '../theme/theme.dart';

// A review, with a photo if the customer wants one
class ReviewScreen extends StatefulWidget {
  const ReviewScreen({super.key, required this.productId});

  final int productId;

  @override
  State<ReviewScreen> createState() => _ReviewScreenState();
}

class _ReviewScreenState extends State<ReviewScreen> {
  final body = TextEditingController();
  int rating = 5;
  XFile? photo;
  bool sending = false;

  @override
  void dispose() {
    body.dispose();
    super.dispose();
  }

  // asked for only now, when the customer has tapped Add photo
  Future<void> pick(ImageSource source) async {
    try {
      // a phone photo can be 10 MB or more: shrink it before it leaves the phone
      final file = await ImagePicker().pickImage(
        source: source,
        maxWidth: 1600,
        imageQuality: 80,
      );
      // null: the customer cancelled. That's a normal outcome
      if (file == null) return;
      setState(() => photo = file);
    } on PlatformException catch (e) {
      // the camera was refused. They're allowed to say no
      if (e.code != 'camera_access_denied') rethrow;
      if (mounted) refused();
    }
  }

  void refused() {
    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        content: Text('To add a photo, allow camera access in Settings.'),
        actions: [
          TextButton(onPressed: () => context.pop(), child: Text('Not now')),
          TextButton(
            onPressed: () {
              context.pop();
              pick(ImageSource.gallery);
            },
            child: Text('Choose from library'),
          ),
        ],
      ),
    );
  }

  void addPhoto() {
    // the keyboard stays down: it would come back after the camera
    FocusManager.instance.primaryFocus?.unfocus();
    showModalBottomSheet<void>(
      context: context,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: Icon(Icons.photo_camera_outlined),
              title: Text('Take photo'),
              onTap: () {
                context.pop();
                pick(ImageSource.camera);
              },
            ),
            ListTile(
              leading: Icon(Icons.photo_library_outlined),
              title: Text('Choose from library'),
              onTap: () {
                context.pop();
                pick(ImageSource.gallery);
              },
            ),
          ],
        ),
      ),
    );
  }

  Future<void> send() async {
    setState(() => sending = true);
    final fields = {'rating': '$rating', 'body': body.text};
    final path = '/api/v1/products/${widget.productId}/reviews';
    try {
      if (photo == null) {
        await apiClient.post(path, {'rating': rating, 'body': body.text});
      } else {
        await apiClient.postForm(path, fields, photo!.path);
      }
      if (!mounted) return;
      // back to the product first, so the thanks shows there
      final messenger = ScaffoldMessenger.of(context);
      context.pop();
      messenger.showSnackBar(
        SnackBar(content: Text('Thanks for your review.')),
      );
    } on ApiException catch (e) {
      // the photo stays: they can try again without taking it twice
      if (!mounted) return;
      setState(() => sending = false);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Write a review')),
      body: ListView(
        padding: EdgeInsets.all(space4),
        children: [
          Row(
            children: [
              for (var i = 1; i <= 5; i++)
                IconButton(
                  onPressed: () => setState(() => rating = i),
                  tooltip: '$i stars',
                  icon: Icon(i <= rating ? Icons.star : Icons.star_border),
                  color: brand,
                ),
            ],
          ),
          TextField(
            controller: body,
            decoration: InputDecoration(labelText: 'Your review'),
            maxLines: 4,
            textCapitalization: TextCapitalization.sentences,
          ),
          SizedBox(height: space4),
          if (photo == null)
            OutlinedButton.icon(
              onPressed: addPhoto,
              icon: Icon(Icons.add_a_photo_outlined),
              label: Text('Add photo'),
            )
          else ...[
            // a preview: people take bad photos
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Image.file(File(photo!.path), height: 220),
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                TextButton(
                  onPressed: () => setState(() => photo = null),
                  child: Text('Remove'),
                ),
                TextButton(onPressed: addPhoto, child: Text('Retake')),
              ],
            ),
          ],
          SizedBox(height: space4),
          FilledButton(
            onPressed: sending ? null : send,
            child: sending
                ? SizedBox.square(
                    dimension: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Text('Post review'),
          ),
        ],
      ),
    );
  }
}

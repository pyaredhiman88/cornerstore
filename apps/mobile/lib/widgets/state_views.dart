import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../services/api_client.dart';
import '../theme/theme.dart';

// Loading, empty and error: drawn the same way on every screen
class LoadingView extends StatelessWidget {
  const LoadingView({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Semantics(label: 'Loading', child: CircularProgressIndicator()),
    );
  }
}

// why it's empty, and what to do about it
class EmptyView extends StatelessWidget {
  const EmptyView({
    super.key,
    required this.message,
    required this.icon,
    this.action,
    this.onAction,
  });

  final String message;
  final IconData icon;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    // short on space, like a phone turned on its side: drop the icon, and scroll
    return LayoutBuilder(
      builder: (context, box) {
        final roomy = box.maxHeight > 200;
        return Center(
          child: SingleChildScrollView(
            padding: EdgeInsets.all(roomy ? space5 : space2),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (roomy) ...[
                  Icon(icon, size: 48, color: muted),
                  SizedBox(height: space3),
                ],
                Text(message, textAlign: TextAlign.center),
                if (action != null) ...[
                  SizedBox(height: space3),
                  FilledButton(onPressed: onAction, child: Text(action!)),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}

// words for people, never the raw exception, and always a way forward
class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.error, required this.onRetry});

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final message = switch (error) {
      ApiException(:final message) => message,
      _ => 'Something went wrong on our side. Please try again.',
    };
    return Center(
      child: SingleChildScrollView(
        padding: EdgeInsets.all(space5),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.cloud_off_outlined, size: 48, color: muted),
            SizedBox(height: space3),
            Text(message, textAlign: TextAlign.center),
            SizedBox(height: space4),
            FilledButton(onPressed: onRetry, child: Text('Try again')),
          ],
        ),
      ),
    );
  }
}

// the right view for an AsyncValue; a refresh keeps the data it has on screen
Widget asyncView<T>(
  AsyncValue<T> value, {
  required Widget Function(T data) data,
  required VoidCallback retry,
  Widget? loading,
}) {
  return value.when(
    loading: () => loading ?? LoadingView(),
    error: (error, _) => ErrorView(error: error, onRetry: retry),
    data: data,
  );
}

import 'package:material_ui/material_ui.dart';

import '../theme/theme.dart';

// With no signal: say so, and how old the saved prices are
class OfflineBar extends StatelessWidget {
  const OfflineBar({super.key, required this.savedAt});

  final DateTime savedAt;

  @override
  Widget build(BuildContext context) {
    final minutes = DateTime.now().difference(savedAt).inMinutes;
    final age = switch (minutes) {
      < 1 => 'just now',
      1 => 'a minute ago',
      < 60 => '$minutes minutes ago',
      _ => 'on ${savedAt.day}/${savedAt.month}',
    };
    return Container(
      width: double.infinity,
      color: ink,
      padding: EdgeInsets.symmetric(horizontal: space4, vertical: space2),
      child: Row(
        children: [
          Icon(Icons.cloud_off, size: 18, color: paper),
          SizedBox(width: space2),
          Expanded(
            child: Text(
              "You're offline. Showing prices saved $age.",
              style: TextStyle(color: paper),
            ),
          ),
        ],
      ),
    );
  }
}

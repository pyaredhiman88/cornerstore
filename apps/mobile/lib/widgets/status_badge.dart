import 'package:material_ui/material_ui.dart';

import '../models/order.dart';
import '../theme/theme.dart';

// A word and a tone for every status, as on the web. Miss a case in the switch: it won't compile.
class StatusBadge extends StatelessWidget {
  const StatusBadge({super.key, required this.status});

  final OrderStatus status;

  @override
  Widget build(BuildContext context) {
    final (label, color) = switch (status) {
      OrderStatus.pending => ('Pending', Color(0xFFB45309)),
      OrderStatus.paid => ('Paid', brand),
      OrderStatus.shipped => ('Shipped', brand),
      OrderStatus.delivered => ('Delivered', Color(0xFF15803D)),
      OrderStatus.cancelled => ('Cancelled', muted),
      OrderStatus.unknown => ('Updating', muted),
    };
    return Container(
      padding: EdgeInsets.symmetric(horizontal: space2, vertical: space1),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(color: color, fontWeight: FontWeight.w600),
      ),
    );
  }
}

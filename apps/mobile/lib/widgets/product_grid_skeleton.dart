import 'package:material_ui/material_ui.dart';

import '../theme/theme.dart';

// Grey cards where the products will be: the same grid, the same sizes, so nothing jumps
class ProductGridSkeleton extends StatelessWidget {
  const ProductGridSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'Loading products',
      child: ExcludeSemantics(
        child: GridView.builder(
          physics: NeverScrollableScrollPhysics(),
          padding: EdgeInsets.all(space4),
          gridDelegate: productGrid(context),
          itemCount: 6,
          itemBuilder: (context, i) => Container(
            padding: EdgeInsets.all(space3),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(child: _bar(double.infinity, null)),
                SizedBox(height: space2),
                _bar(110, 16),
                SizedBox(height: space1),
                _bar(60, 14),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _bar(double width, double? height) => Container(
    width: width,
    height: height,
    decoration: BoxDecoration(
      color: Color(0xFFE9E7E1),
      borderRadius: BorderRadius.circular(8),
    ),
  );
}

// as many columns as fit: about 220 wide each, wider when the text is bigger
SliverGridDelegate productGrid(BuildContext context) {
  final textScale = MediaQuery.textScalerOf(context).scale(16) / 16;
  return SliverGridDelegateWithMaxCrossAxisExtent(
    maxCrossAxisExtent: 220 * textScale,
    mainAxisSpacing: space4,
    crossAxisSpacing: space4,
    childAspectRatio: 0.75,
  );
}

import 'package:material_ui/material_ui.dart';

class LayoutDemo extends StatelessWidget {
  const LayoutDemo({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Color(0xFFE8F0EA),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Coffee Mug',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
            ),
            Text('\$12.00'),
            SizedBox(height: 12),
            ElevatedButton(onPressed: () {}, child: Text('Add to cart')),
            Row(
              children: [
                Stack(
                  children: [
                    Icon(Icons.local_cafe, size: 64),
                    Positioned(
                      top: 0,
                      left: 0,
                      child: Container(
                        color: Colors.amber,
                        child: Text('Sale'),
                      ),
                    ),
                  ],
                ),
                Expanded(
                  child: Text(
                    'Hand-thrown stoneware mug with a speckled glossy glaze',
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

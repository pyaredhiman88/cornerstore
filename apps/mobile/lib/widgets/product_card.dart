import 'package:material_ui/material_ui.dart';
import 'package:cached_network_image/cached_network_image.dart';

import '../models/product.dart';
import '../services/api_client.dart';
import '../theme/theme.dart';

class ProductCard extends StatelessWidget {
  const ProductCard({super.key, required this.product, required this.onTap});

  final Product product;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: EdgeInsets.all(space3),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Stack(
                  children: [
                    Container(
                      decoration: BoxDecoration(
                        color: paper,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      clipBehavior: Clip.antiAlias,
                      width: double.infinity,
                      height: double.infinity,
                      child: CachedNetworkImage(
                        imageUrl: '${ApiClient.imagesUrl}${product.image}',
                        fit: BoxFit.cover,
                        placeholder: (context, url) => Center(
                          child: CircularProgressIndicator(strokeWidth: 2),
                        ),
                        errorWidget: (context, url, error) => Center(
                          child: Icon(
                            Icons.image_not_supported_outlined,
                            color: muted,
                          ),
                        ),
                      ),
                    ),
                    if (product.onSale)
                      Positioned(
                        top: space2,
                        left: space2,
                        child: Text('Sale'),
                      ),
                  ],
                ),
              ),
              SizedBox(height: space2),
              Text(
                product.name,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              Text(product.priceLabel),
            ],
          ),
        ),
      ),
    );
  }
}

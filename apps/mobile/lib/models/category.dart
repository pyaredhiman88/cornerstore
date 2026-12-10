class Category {
  const Category({required this.slug, required this.name});

  final String slug;
  final String name;

  factory Category.fromJson(Map<String, dynamic> json) {
    return Category(slug: json['slug'] as String, name: json['name'] as String);
  }
}

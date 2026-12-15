class Address {
  const Address({
    required this.id,
    required this.fullName,
    required this.line1,
    this.line2,
    required this.city,
    required this.postcode,
    required this.country,
    required this.isDefault,
  });

  final int id;
  final String fullName;
  final String line1;
  final String? line2;
  final String city;
  final String postcode;
  final String country;
  final bool isDefault;

  factory Address.fromJson(Map<String, dynamic> json) => Address(
    id: json['id'] as int,
    fullName: json['fullName'] as String,
    line1: json['line1'] as String,
    line2: json['line2'] as String?,
    city: json['city'] as String,
    postcode: json['postcode'] as String,
    country: json['country'] as String,
    isDefault: json['isDefault'] as bool,
  );

  String get oneLine => '$line1, $city $postcode';
}

import 'dart:convert';
import 'dart:developer';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

class ApiException implements Exception {
  ApiException(this.message, {this.status});

  final String message;
  final int? status;

  @override
  String toString() => message;
}

class ApiClient {
  static const baseUrl = String.fromEnvironment('API_URL');
  // the pictures' address: a build setting too (the emulator's address only while developing)
  static const imagesUrl = String.fromEnvironment(
    'IMAGES_URL',
    defaultValue: 'http://10.0.2.2:8080',
  );

  // The phone's own plain-HTTP rules don't cover Dart's networking: a release build refuses plain HTTP itself
  static void checkAddresses({
    bool release = kReleaseMode,
    List<String> urls = const [baseUrl, imagesUrl],
  }) {
    for (final url in urls) {
      if (release && !url.startsWith('https://')) {
        throw StateError('A release build needs https addresses, not "$url"');
      }
    }
  }

  String? token;
  void Function()? onSignedOut;

  Map<String, String> get _headers => {
    'Content-Type': 'application/json',
    'X-Client': 'mobile',
    if (token != null) 'Authorization': 'Bearer $token',
  };

  Future<dynamic> get(String path) => _send(
    path,
    () => http.get(Uri.parse('$baseUrl$path'), headers: _headers),
  );

  Future<dynamic> post(String path, Map<String, dynamic> data) => _send(
    path,
    () => http.post(
      Uri.parse('$baseUrl$path'),
      headers: _headers,
      body: jsonEncode(data),
    ),
  );

  Future<dynamic> put(String path, Map<String, dynamic> data) => _send(
    path,
    () => http.put(
      Uri.parse('$baseUrl$path'),
      headers: _headers,
      body: jsonEncode(data),
    ),
  );

  Future<dynamic> patch(String path, Map<String, dynamic> data) => _send(
    path,
    () => http.patch(
      Uri.parse('$baseUrl$path'),
      headers: _headers,
      body: jsonEncode(data),
    ),
  );

  // multipart form data: text fields, and one file in a part called image
  Future<dynamic> postForm(
    String path,
    Map<String, String> fields,
    String filePath,
  ) => _send(path, () async {
    final request = http.MultipartRequest('POST', Uri.parse('$baseUrl$path'))
      ..headers.addAll({
        'X-Client': 'mobile',
        if (token != null) 'Authorization': 'Bearer $token',
      })
      ..fields.addAll(fields)
      ..files.add(await http.MultipartFile.fromPath('image', filePath));
    return http.Response.fromStream(await request.send());
  });

  Future<dynamic> delete(String path) => _send(
    path,
    () => http.delete(Uri.parse('$baseUrl$path'), headers: _headers),
  );

  Future<dynamic> _send(
    String path,
    Future<http.Response> Function() request,
  ) async {
    final http.Response response;
    try {
      response = await request().timeout(Duration(seconds: 10));
    } on Exception {
      // offline, or our server isn't answering: the phone can't tell which
      throw ApiException(
        "Couldn't reach the shop. Check your connection and try again.",
      );
    }
    if (response.statusCode == 401 && token != null) onSignedOut?.call();
    // 204, no content: a delete that worked. There's no body to read.
    if (response.statusCode == 204) return null;
    final dynamic body;
    try {
      body = jsonDecode(response.body);
    } on FormatException {
      log('Not JSON from $path, status ${response.statusCode}');
      throw ApiException(
        'Something went wrong. Please try again.',
        status: response.statusCode,
      );
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        body['error']['message'] as String,
        status: response.statusCode,
      );
    }
    return body;
  }
}

final apiClient = ApiClient();

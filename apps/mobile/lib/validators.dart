String? requiredText(String? value, String message) {
  if (value == null || value.trim().isEmpty) return message;
  return null;
}

String? validEmail(String? value) {
  if (value == null || value.trim().isEmpty) return 'Enter your email';
  if (!value.contains('@')) return 'Enter a valid email';
  return null;
}

String? minLength(String? value, int length) {
  if (value == null || value.trim().length < length) {
    return 'At least $length characters';
  }
  return null;
}

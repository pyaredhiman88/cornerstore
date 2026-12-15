import 'package:material_ui/material_ui.dart';

const brand = Color(0xFF1F6F54);
const ink = Color(0xFF1D232B);
const muted = Color(0xFF5B6573);
const paper = Color(0xFFF7F6F2);

const space1 = 4.0;
const space2 = 8.0;
const space3 = 12.0;
const space4 = 16.0;
const space5 = 24.0;
const space6 = 32.0;

final appTheme = ThemeData(
  colorScheme: ColorScheme.fromSeed(seedColor: brand, primary: brand),
  scaffoldBackgroundColor: paper,
  textTheme: TextTheme(
    titleMedium: TextStyle(
      fontSize: 16,
      fontWeight: FontWeight.w600,
      color: ink,
    ),
    bodyMedium: TextStyle(fontSize: 14, color: muted),
  ),
);

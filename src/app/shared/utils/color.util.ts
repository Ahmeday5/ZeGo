const FLUTTER_ARGB = /^0x([0-9a-f]{2})([0-9a-f]{6})$/i;
const HEX_RGB = /^#?([0-9a-f]{6})$/i;

/**
 * يحوّل لون قادم من تطبيق Flutter (`0xAARRGGBB`) أو hex عادي إلى لون CSS (`#RRGGBB`).
 * يرجّع null لو القيمة مش لون مفهوم، عشان الواجهة تقرر تعرض إيه بدلها.
 */
export function toCssColor(color: string | null | undefined): string | null {
  if (!color) return null;
  const value = color.trim();

  const argb = value.match(FLUTTER_ARGB);
  if (argb) return `#${argb[2].toUpperCase()}`;

  const hex = value.match(HEX_RGB);
  if (hex) return `#${hex[1].toUpperCase()}`;

  return null;
}

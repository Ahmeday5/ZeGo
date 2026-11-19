import { DriverDetail } from '../../../types/driver.type';

/*
 * View-model صفحة تفاصيل الكابتن: دوال pure بتحوّل الـ DTO اللي راجع من
 * GET /api/Dashboard/driver/{id} لشكل جاهز للعرض — بعيدًا عن الـ component عشان تبقى قابلة للاختبار.
 */

/** الـ backend بيرجّع رابط الـ host لوحده (أو مسار مش لصورة) لما الصورة مش مرفوعة. */
const IMAGE_FILE_PATTERN = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i;

/** DateTime.MinValue في .NET — معناه إن التاريخ مش متسجّل. */
const EMPTY_DATE_PREFIX = '0001-01-01';

/** عدد الأيام اللي قبلها نعتبر المستند "قارب على الانتهاء". */
export const EXPIRING_SOON_DAYS = 30;

const MS_PER_DAY = 86_400_000;

export interface DocumentFace {
  label: string;
  /** null = الصورة غير مرفوعة. */
  url: string | null;
}

export type ExpiryState = 'expired' | 'expiring' | 'valid';

export interface ExpiryInfo {
  state: ExpiryState;
  /** YYYY-MM-DD */
  date: string;
  /** سالب لو منتهي. */
  daysLeft: number;
}

export interface DriverDocument {
  key: 'driving-license' | 'national-id' | 'car-license';
  title: string;
  icon: string;
  faces: DocumentFace[];
  expiry: ExpiryInfo | null;
  meta: { label: string; value: string } | null;
}

export interface GalleryImage {
  url: string;
  title: string;
}

export interface UploadProgress {
  uploaded: number;
  total: number;
  percent: number;
}

export type StarFill = 'full' | 'half' | 'empty';

/** يرجّع الرابط لو بيشاور فعلًا على ملف صورة، وإلا null. */
export function validImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return IMAGE_FILE_PATTERN.test(new URL(url).pathname) ? url : null;
  } catch {
    return null;
  }
}

/** يرجّع YYYY-MM-DD أو null لو التاريخ فاضي/غير مسجّل. */
export function normalizeDate(value: string | null | undefined): string | null {
  if (!value || value.startsWith(EMPTY_DATE_PREFIX)) return null;
  const datePart = value.split('T')[0];
  return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : null;
}

export function getExpiryInfo(value: string | null | undefined, today = new Date()): ExpiryInfo | null {
  const date = normalizeDate(value);
  if (!date) return null;

  const [y, m, d] = date.split('-').map(Number);
  const expiry = Date.UTC(y, m - 1, d);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const daysLeft = Math.round((expiry - now) / MS_PER_DAY);

  const state: ExpiryState =
    daysLeft < 0 ? 'expired' : daysLeft <= EXPIRING_SOON_DAYS ? 'expiring' : 'valid';
  return { state, date, daysLeft };
}

/**
 * ربط الحقول بالمستندات:
 * - رخصة القيادة  → driverLicenseImageUrl / driverLicenseExpiryDate
 * - رخصة المركبة → أمامي: licenseImageUrl (DriversLicense) — خلفي: carLicenseUrl (DriverCarLicense) — انتهاء: licenseExpiryDate
 */
export function buildDriverDocuments(driver: DriverDetail): DriverDocument[] {
  return [
    {
      key: 'national-id',
      title: 'البطاقة الشخصية',
      icon: 'fa-solid fa-address-card',
      faces: [
        { label: 'الوجه الأمامي', url: validImageUrl(driver.nationalIdImageUrlFront) },
        { label: 'الوجه الخلفي', url: validImageUrl(driver.nationalIdImageUrlBehind) },
      ],
      expiry: null,
      meta: driver.nationalId ? { label: 'الرقم القومي', value: driver.nationalId } : null,
    },
    {
      key: 'car-license',
      title: 'رخصة المركبة',
      icon: 'fa-solid fa-car-side',
      faces: [
        { label: 'الوجه الأمامي', url: validImageUrl(driver.licenseImageUrl) },
        { label: 'الوجه الخلفي', url: validImageUrl(driver.carLicenseUrl) },
      ],
      expiry: getExpiryInfo(driver.licenseExpiryDate),
      meta: null,
    },
    {
      key: 'driving-license',
      title: 'رخصة القيادة',
      icon: 'fa-solid fa-id-card',
      faces: [{ label: 'صورة الرخصة', url: validImageUrl(driver.driverLicenseImageUrl) }],
      expiry: getExpiryInfo(driver.driverLicenseExpiryDate),
      meta: null,
    },
  ];
}

/** كل الصور المتاحة في الصفحة بترتيب العرض — للتنقل بينها في المعاينة. */
export function buildGallery(driver: DriverDetail, documents: DriverDocument[]): GalleryImage[] {
  const images: GalleryImage[] = [];
  const profile = validImageUrl(driver.driverProfile);
  const car = validImageUrl(driver.carImgUrl);

  if (profile) images.push({ url: profile, title: 'صورة الكابتن' });
  if (car) images.push({ url: car, title: 'صورة المركبة' });

  for (const doc of documents) {
    for (const face of doc.faces) {
      if (face.url) {
        const title = doc.faces.length > 1 ? `${doc.title} — ${face.label}` : doc.title;
        images.push({ url: face.url, title });
      }
    }
  }
  return images;
}

export function getUploadProgress(documents: DriverDocument[]): UploadProgress {
  const faces = documents.flatMap((d) => d.faces);
  const uploaded = faces.filter((f) => f.url).length;
  const total = faces.length;
  return { uploaded, total, percent: total ? Math.round((uploaded / total) * 100) : 0 };
}

/** 5 نجوم بأنصاف. */
export function ratingStars(rating: number | null | undefined): StarFill[] {
  const value = Math.max(0, Math.min(5, Math.round((rating ?? 0) * 2) / 2));
  return Array.from({ length: 5 }, (_, i) =>
    value >= i + 1 ? 'full' : value >= i + 0.5 ? 'half' : 'empty',
  );
}

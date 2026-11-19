import {
  buildDriverDocuments,
  buildGallery,
  getExpiryInfo,
  getUploadProgress,
  normalizeDate,
  ratingStars,
  validImageUrl,
} from './driver-details.model';
import { DRIVER_100, HOST } from './driver.fixture.spec-helper';

describe('driver-details.model', () => {
  describe('validImageUrl', () => {
    it('accepts real image paths', () => {
      expect(validImageUrl(`${HOST}//Images/a.jpg`)).toBe(`${HOST}//Images/a.jpg`);
      expect(validImageUrl(`${HOST}/x/y.PNG`)).not.toBeNull();
    });

    it('rejects host-only, non-image and malformed values', () => {
      expect(validImageUrl(`${HOST}/`)).toBeNull();
      expect(validImageUrl(`${HOST}/9927127`)).toBeNull();
      expect(validImageUrl('not a url')).toBeNull();
      expect(validImageUrl(null)).toBeNull();
    });
  });

  describe('normalizeDate / getExpiryInfo', () => {
    const today = new Date(2026, 10, 19); // 2026-11-19

    it('treats .NET MinValue as no date', () => {
      expect(normalizeDate('0001-01-01')).toBeNull();
      expect(getExpiryInfo('0001-01-01T00:00:00', today)).toBeNull();
    });

    it('classifies expired / expiring / valid', () => {
      expect(getExpiryInfo('2026-11-18', today)).toEqual({ state: 'expired', date: '2026-11-18', daysLeft: -1 });
      expect(getExpiryInfo('2026-11-19', today)?.state).toBe('expiring');
      expect(getExpiryInfo('2026-12-19', today)).toEqual({ state: 'expiring', date: '2026-12-19', daysLeft: 30 });
      expect(getExpiryInfo('2027-04-03', today)?.state).toBe('valid');
    });
  });

  describe('buildDriverDocuments', () => {
    const docs = buildDriverDocuments(DRIVER_100);
    const byKey = (k: string) => docs.find((d) => d.key === k)!;

    it('maps car-license front/back to licenseImageUrl/carLicenseUrl', () => {
      const car = byKey('car-license');
      expect(car.faces.map((f) => f.url)).toEqual([DRIVER_100.licenseImageUrl, DRIVER_100.carLicenseUrl!]);
      expect(car.expiry?.date).toBe('2027-04-03');
    });

    it('marks broken national-id back and empty driving license as missing', () => {
      expect(byKey('national-id').faces[1].url).toBeNull();
      expect(byKey('driving-license').faces[0].url).toBeNull();
      expect(byKey('driving-license').expiry).toBeNull();
    });

    it('reports upload progress', () => {
      expect(getUploadProgress(docs)).toEqual({ uploaded: 3, total: 5, percent: 60 });
    });

    it('builds a gallery of only valid images, profile and car first', () => {
      const gallery = buildGallery(DRIVER_100, docs);
      expect(gallery.length).toBe(5);
      expect(gallery[0].title).toBe('صورة الكابتن');
      expect(gallery[1].title).toBe('صورة المركبة');
    });
  });

  it('ratingStars rounds to halves and clamps', () => {
    expect(ratingStars(0)).toEqual(['empty', 'empty', 'empty', 'empty', 'empty']);
    expect(ratingStars(3.6)).toEqual(['full', 'full', 'full', 'half', 'empty']);
    expect(ratingStars(9)).toEqual(['full', 'full', 'full', 'full', 'full']);
  });
});

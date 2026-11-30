import { Injectable, NgZone, inject, signal } from '@angular/core';
import { GOOGLE_MAPS_API_KEY } from '../../../core/constants/api.const';

/** بيحمّل Google Maps JS API مرة واحدة بس في عمر التطبيق (مع مكتبة marker). */
@Injectable({ providedIn: 'root' })
export class GoogleMapsLoaderService {
  private loading?: Promise<void>;
  private readonly zone = inject(NgZone);

  /**
   * جوجل بتنادي window.gm_authFailure لما الـ key يترفض
   * (RefererNotAllowedMapError / InvalidKeyMapError / Billing ...).
   */
  readonly authError = signal<string | null>(null);

  constructor() {
    (window as any).gm_authFailure = () =>
      this.zone.run(() =>
        this.authError.set(
          `مفتاح خرائط جوجل مرفوض على الدومين ده (${location.host}). ` +
            'لازم الدومين يتضاف في Website restrictions بتاعة الـ key في Google Cloud Console.',
        ),
      );
  }

  load(): Promise<void> {
    if (typeof google !== 'undefined' && google.maps?.marker) return Promise.resolve();
    if (this.loading) return this.loading;

    this.loading = new Promise<void>((resolve, reject) => {
      const cb = '__zegoMapsReady';
      (window as any)[cb] = () => {
        delete (window as any)[cb];
        resolve();
      };
      const script = document.createElement('script');
      script.src =
        `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}` +
        `&libraries=marker&language=ar&region=EG&loading=async&callback=${cb}`;
      script.async = true;
      script.defer = true;
      script.onerror = () => {
        this.loading = undefined;
        script.remove();
        reject(new Error('تعذر تحميل خرائط جوجل. تأكد من الاتصال بالإنترنت ومن مفتاح الخريطة.'));
      };
      document.head.appendChild(script);
    });
    return this.loading;
  }
}

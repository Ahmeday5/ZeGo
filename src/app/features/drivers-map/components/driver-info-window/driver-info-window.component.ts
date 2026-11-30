import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RelativeTimeArPipe } from '../../pipes/relative-time-ar.pipe';
import {
  CAR_TYPE_AR,
  MapDriver,
  STATUS_AR,
  TRIP_STATUS_AR,
  VEHICLE_IMAGE,
} from '../../models/drivers-map.models';

@Component({
  selector: 'app-driver-info-window',
  standalone: true,
  imports: [RouterLink, RelativeTimeArPipe],
  templateUrl: './driver-info-window.component.html',
  styleUrl: './driver-info-window.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriverInfoWindowComponent {
  readonly driver = input.required<MapDriver>();
  readonly now = input<number>(Date.now());

  readonly statusAr = STATUS_AR;
  readonly carTypeAr = CAR_TYPE_AR;
  readonly tripStatusAr = TRIP_STATUS_AR;
  readonly vehicleImage = VEHICLE_IMAGE;

  /** لو الصورة فشلت في التحميل نعرض الـ placeholder. */
  readonly imageFailed = signal<string | null>(null);

  /**
   * يحوّل لون العربية لقيمة CSS.
   * بيدعم صيغة Flutter (0xAARRGGBB) و 0xRRGGBB وأي لون CSS صالح (#hex، اسم لون...).
   */
  toCssColor(value: string | null | undefined): string | null {
    const v = value?.trim();
    if (!v) return null;

    const hex = v.match(/^(?:0x)?([0-9a-f]{8})$/i);
    if (hex) {
      // 0xAARRGGBB
      const n = hex[1];
      const a = parseInt(n.slice(0, 2), 16) / 255;
      const r = parseInt(n.slice(2, 4), 16);
      const g = parseInt(n.slice(4, 6), 16);
      const b = parseInt(n.slice(6, 8), 16);
      return `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`;
    }

    const short = v.match(/^(?:0x)?([0-9a-f]{6})$/i);
    if (short) return `#${short[1]}`;

    if (typeof CSS !== 'undefined' && CSS.supports('color', v)) return v;
    return null;
  }

  hasImage(d: MapDriver): boolean {
    return !!d.profileImageUrl && this.imageFailed() !== d.profileImageUrl;
  }
}

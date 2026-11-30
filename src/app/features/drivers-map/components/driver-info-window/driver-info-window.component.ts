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

  hasImage(d: MapDriver): boolean {
    return !!d.profileImageUrl && this.imageFailed() !== d.profileImageUrl;
  }
}

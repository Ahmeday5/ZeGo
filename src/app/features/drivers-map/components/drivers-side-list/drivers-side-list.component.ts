import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { RelativeTimeArPipe } from '../../pipes/relative-time-ar.pipe';
import {
  CAR_TYPE_AR,
  MapDriver,
  PINK_TYPES,
  STATUS_AR,
  VEHICLE_IMAGE,
} from '../../models/drivers-map.models';

@Component({
  selector: 'app-drivers-side-list',
  standalone: true,
  imports: [ScrollingModule, RelativeTimeArPipe],
  templateUrl: './drivers-side-list.component.html',
  styleUrl: './drivers-side-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriversSideListComponent {
  readonly drivers = input.required<MapDriver[]>();
  readonly selectedId = input<number | null>(null);
  /** للوقت النسبي — بيتحدّث من الصفحة كل دقيقة. */
  readonly now = input<number>(Date.now());
  readonly driverSelect = output<number>();
  readonly closeList = output<void>();

  // cdkVirtualFor بيدي الـ item كـ any، فبنستخدم helpers متعرّفة الـ type
  statusOf(d: MapDriver): string {
    return STATUS_AR[d.status];
  }
  carTypeOf(d: MapDriver): string {
    return CAR_TYPE_AR[d.carType] ?? d.carType;
  }
  vehicleOf(d: MapDriver): string {
    return VEHICLE_IMAGE[d.carType] ?? VEHICLE_IMAGE.Car;
  }
  isPink(d: MapDriver): boolean {
    return PINK_TYPES.has(d.carType);
  }

  readonly trackById = (_: number, d: MapDriver) => d.id;
}

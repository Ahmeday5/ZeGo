import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DriverMapStatus, MapStats } from '../../models/drivers-map.models';

@Component({
  selector: 'app-map-stats',
  standalone: true,
  template: `
    <div class="ms-grid">
      <button type="button" class="ms-card ms-total" [class.active]="activeStatuses().length === 0" (click)="statusClick.emit(null)">
        <span class="ms-icon"><i class="fa-solid fa-users"></i></span>
        <span class="ms-body"><span class="ms-label">الإجمالي</span><span class="ms-value">{{ stats().total }}</span></span>
      </button>
      <button type="button" class="ms-card ms-online" [class.active]="isOnly('Online')" (click)="statusClick.emit('Online')">
        <span class="ms-icon"><i class="fa-solid fa-circle-check"></i></span>
        <span class="ms-body"><span class="ms-label">متاح</span><span class="ms-value">{{ stats().online }}</span></span>
      </button>
      <button type="button" class="ms-card ms-ontrip" [class.active]="isOnly('OnTrip')" (click)="statusClick.emit('OnTrip')">
        <span class="ms-icon"><i class="fa-solid fa-route"></i></span>
        <span class="ms-body"><span class="ms-label">في رحلة</span><span class="ms-value">{{ stats().onTrip }}</span></span>
      </button>
      <button type="button" class="ms-card ms-offline" [class.active]="isOnly('Offline')" (click)="statusClick.emit('Offline')">
        <span class="ms-icon"><i class="fa-solid fa-power-off"></i></span>
        <span class="ms-body"><span class="ms-label">غير متصل</span><span class="ms-value">{{ stats().offline }}</span></span>
      </button>
    </div>
  `,
  styles: [
    `
      :host { display: block; }
      .ms-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
      .ms-card {
        --c: var(--main-color);
        display: flex; align-items: center; gap: 10px;
        background: #fff; border: 2px solid transparent; border-radius: 12px;
        padding: 10px 12px; text-align: right; cursor: pointer;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
        transition: border-color 0.15s, transform 0.15s;
      }
      .ms-card:hover { transform: translateY(-1px); }
      .ms-card.active { border-color: var(--c); }
      .ms-icon {
        width: 40px; height: 40px; border-radius: 10px; flex-shrink: 0;
        display: grid; place-items: center;
        background: color-mix(in srgb, var(--c) 14%, #fff); color: var(--c);
      }
      .ms-body { display: flex; flex-direction: column; min-width: 0; }
      .ms-label { font-size: 0.8rem; color: #64748b; }
      .ms-value { font-size: 1.35rem; font-weight: 800; color: #0f172a; line-height: 1.2; }
      .ms-online { --c: #16a34a; }
      .ms-ontrip { --c: #2563eb; }
      .ms-offline { --c: #6b7280; }
      @media (max-width: 768px) {
        .ms-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .ms-icon { width: 34px; height: 34px; }
        .ms-value { font-size: 1.1rem; }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapStatsComponent {
  readonly stats = input.required<MapStats>();
  readonly activeStatuses = input<DriverMapStatus[]>([]);
  /** null = الكل */
  readonly statusClick = output<DriverMapStatus | null>();

  isOnly(s: DriverMapStatus): boolean {
    const a = this.activeStatuses();
    return a.length === 1 && a[0] === s;
  }
}

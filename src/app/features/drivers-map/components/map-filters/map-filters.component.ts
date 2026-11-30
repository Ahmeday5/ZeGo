import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { Government } from '../../../../types/government.type';
import {
  CAR_TYPES,
  CAR_TYPE_AR,
  CarType,
  DRIVER_STATUSES,
  DriverMapStatus,
  MapFilters,
  STATUS_AR,
} from '../../models/drivers-map.models';

@Component({
  selector: 'app-map-filters',
  standalone: true,
  templateUrl: './map-filters.component.html',
  styleUrl: './map-filters.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapFiltersComponent implements OnInit {
  readonly filters = input.required<MapFilters>();
  readonly governments = input<Government[]>([]);
  readonly filtersChange = output<Partial<MapFilters>>();

  readonly carTypes = CAR_TYPES;
  readonly carTypeAr = CAR_TYPE_AR;
  readonly statuses = DRIVER_STATUSES;
  readonly statusAr = STATUS_AR;

  /** قيمة البحث المكتوبة (قبل الـ debounce). */
  readonly searchText = signal('');
  private readonly search$ = new Subject<string>();
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    // لو الفلاتر اتغيرت من برة (URL / مسح الفلاتر) نحدّث خانة البحث
    effect(
      () => {
        const s = this.filters().search;
        if (s !== this.searchText().trim()) this.searchText.set(s);
      },
      { allowSignalWrites: true },
    );
  }

  ngOnInit(): void {
    this.search$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((search) => this.filtersChange.emit({ search }));
  }

  onSearch(value: string): void {
    this.searchText.set(value);
    this.search$.next(value.trim());
  }

  clearSearch(): void {
    this.searchText.set('');
    this.search$.next('');
  }

  onGovernment(value: string): void {
    this.filtersChange.emit({ governmentId: value ? Number(value) : null });
  }

  onCarType(value: string): void {
    this.filtersChange.emit({ carType: (value || null) as CarType | null });
  }

  onActive(value: string): void {
    this.filtersChange.emit({ isActive: value === '' ? null : value === 'true' });
  }

  toggleStatus(status: DriverMapStatus): void {
    const cur = this.filters().statuses;
    const next = cur.includes(status) ? cur.filter((s) => s !== status) : [...cur, status];
    // لو اختار الـ 3 يبقى زي "الكل"
    this.filtersChange.emit({ statuses: next.length === DRIVER_STATUSES.length ? [] : next });
  }

  clearAll(): void {
    this.searchText.set('');
    this.filtersChange.emit({ governmentId: null, carType: null, statuses: [], isActive: null, search: '' });
  }

  hasAnyFilter(): boolean {
    const f = this.filters();
    return f.governmentId != null || f.carType != null || f.statuses.length > 0 || f.isActive != null || !!f.search;
  }

  activeValue(): string {
    const v = this.filters().isActive;
    return v == null ? '' : String(v);
  }
}

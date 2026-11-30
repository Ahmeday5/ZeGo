import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';
import { DriversMapApiService } from './drivers-map-api.service';
import {
  DriverLocationEvent,
  DriversMapResponse,
  EMPTY_FILTERS,
  MapDriver,
  MapFilters,
  MapStats,
  OFFLINE_AFTER_MS,
  parseUtc,
  STATUS_ORDER,
} from '../models/drivers-map.models';

/** State الصفحة — بيتعمله provide في الـ page component (instance لكل زيارة). */
@Injectable()
export class DriversMapStore {
  private readonly api = inject(DriversMapApiService);

  readonly drivers = signal<Map<number, MapDriver>>(new Map());
  readonly filters = signal<MapFilters>({ ...EMPTY_FILTERS });
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly selectedDriverId = signal<number | null>(null);
  /** بيزيد مع كل تحميل كامل ناجح — الخريطة بتستخدمه عشان تعمل fitBounds أول مرة. */
  readonly loadVersion = signal(0);

  /** السائقين بعد كل الفلاتر ماعدا فلتر الحالة (للعدادات). */
  private readonly driversWithoutStatusFilter = computed(() => {
    const f = this.filters();
    const q = normalize(f.search);
    const out: MapDriver[] = [];
    for (const d of this.drivers().values()) {
      if (f.governmentId != null && d.governmentId !== f.governmentId) continue;
      if (f.carType && d.carType !== f.carType) continue;
      if (f.isActive != null && d.isActive !== f.isActive) continue;
      if (q && !matchesSearch(d, q)) continue;
      out.push(d);
    }
    return out;
  });

  readonly visibleDrivers = computed(() => {
    const statuses = this.filters().statuses;
    const list = statuses.length
      ? this.driversWithoutStatusFilter().filter((d) => statuses.includes(d.status))
      : this.driversWithoutStatusFilter().slice();
    return list.sort(
      (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.name.localeCompare(b.name, 'ar'),
    );
  });

  readonly stats = computed<MapStats>(() => {
    const s: MapStats = { total: 0, online: 0, onTrip: 0, offline: 0 };
    for (const d of this.driversWithoutStatusFilter()) {
      s.total++;
      if (d.status === 'Online') s.online++;
      else if (d.status === 'OnTrip') s.onTrip++;
      else s.offline++;
    }
    return s;
  });

  readonly selectedDriver = computed(() => {
    const id = this.selectedDriverId();
    return id == null ? null : this.drivers().get(id) ?? null;
  });

  load(): Observable<DriversMapResponse> {
    this.loading.set(true);
    this.error.set(null);
    return this.api.getDriversMap().pipe(
      tap({
        next: (res) => {
          const map = new Map<number, MapDriver>();
          for (const d of res.drivers ?? []) {
            if (d.lat == null || d.lng == null) continue;
            map.set(d.id, d);
          }
          this.drivers.set(map);
          this.markStaleOffline();
          this.loadVersion.update((v) => v + 1);
        },
        error: (err: Error) => this.error.set(err.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  /** بيطبق batch كامل من أحداث SignalR في تحديث واحد للـ signal. */
  applyLocationEvents(events: DriverLocationEvent[]): void {
    if (!events.length) return;
    const next = new Map(this.drivers());
    for (const e of events) {
      const existing = next.get(e.id);
      // merge: الحقول اللي في الـ event بس، والباقي (phone, carModel, ...) يفضل زي ما هو
      next.set(e.id, existing ? { ...existing, ...e } : { ...e });
    }
    this.drivers.set(next);
  }

  /** أي سائق مش في رحلة ومحدّثش موقعه من 30 دقيقة → Offline. */
  markStaleOffline(now = Date.now()): void {
    let next: Map<number, MapDriver> | null = null;
    for (const d of this.drivers().values()) {
      if (d.status === 'OnTrip' || d.status === 'Offline') continue;
      const t = parseUtc(d.lastLocationUpdate);
      if (isNaN(t) || now - t > OFFLINE_AFTER_MS) {
        next ??= new Map(this.drivers());
        next.set(d.id, { ...d, status: 'Offline' });
      }
    }
    if (next) this.drivers.set(next);
  }

  setFilters(patch: Partial<MapFilters>): void {
    this.filters.update((f) => ({ ...f, ...patch }));
  }

  select(id: number | null): void {
    this.selectedDriverId.set(id);
  }
}

function normalize(s: string): string {
  return (s ?? '').trim().toLowerCase().replace(/\s+/g, '');
}

function matchesSearch(d: MapDriver, q: string): boolean {
  return (
    normalize(d.name).includes(q) ||
    normalize(d.phone ?? '').includes(q) ||
    normalize(d.carNumber ?? '').includes(q)
  );
}

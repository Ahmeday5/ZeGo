import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { GoogleMap, MapInfoWindow } from '@angular/google-maps';
import { BreakpointObserver } from '@angular/cdk/layout';
import { bufferTime, filter, interval, map } from 'rxjs';
import { GOOGLE_MAPS_MAP_ID } from '../../../../core/constants/api.const';
import { DriversMapStore } from '../../services/drivers-map.store';
import { DriverHubService } from '../../services/driver-hub.service';
import { DriversMapApiService } from '../../services/drivers-map-api.service';
import { GoogleMapsLoaderService } from '../../services/google-maps-loader.service';
import { DriverMarkerLayer } from '../../utils/driver-marker-layer';
import {
  CAR_TYPES,
  CarType,
  DRIVER_STATUSES,
  DriverLocationEvent,
  DriverMapStatus,
  EMPTY_FILTERS,
  MapFilters,
} from '../../models/drivers-map.models';
import { MapFiltersComponent } from '../map-filters/map-filters.component';
import { MapStatsComponent } from '../map-stats/map-stats.component';
import { DriversSideListComponent } from '../drivers-side-list/drivers-side-list.component';
import { DriverInfoWindowComponent } from '../driver-info-window/driver-info-window.component';

const BATCH_MS = 500;
const OFFLINE_CHECK_MS = 60_000;
const SAFETY_REFETCH_MS = 5 * 60_000;
const DRIVER_ZOOM = 16;
/** مركز مصر تقريباً — قبل ما البيانات توصل. */
const DEFAULT_CENTER: google.maps.LatLngLiteral = { lat: 26.8, lng: 30.8 };
/** حدود مصر (مع هامش بسيط) — الخريطة مش بتخرج برّاها. */
const EGYPT_BOUNDS: google.maps.LatLngBoundsLiteral = {
  south: 21.5,
  north: 32.0,
  west: 24.5,
  east: 37.2,
};

@Component({
  selector: 'app-drivers-map-page',
  standalone: true,
  imports: [
    GoogleMap,
    MapInfoWindow,
    MapFiltersComponent,
    MapStatsComponent,
    DriversSideListComponent,
    DriverInfoWindowComponent,
  ],
  providers: [DriversMapStore],
  templateUrl: './drivers-map-page.component.html',
  styleUrl: './drivers-map-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriversMapPageComponent implements OnInit, OnDestroy {
  readonly store = inject(DriversMapStore);
  readonly hub = inject(DriverHubService);
  private readonly api = inject(DriversMapApiService);
  private readonly mapsLoader = inject(GoogleMapsLoaderService);
  private readonly zone = inject(NgZone);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild(MapInfoWindow) private infoWindow?: MapInfoWindow;

  readonly mapsReady = signal(false);
  private readonly mapsLoadError = signal<string | null>(null);
  /** فشل تحميل السكربت، أو جوجل رفضت الـ key. */
  readonly mapsError = computed(() => this.mapsLoadError() ?? this.mapsLoader.authError());
  private readonly mapInstance = signal<google.maps.Map | null>(null);
  private layer?: DriverMarkerLayer;
  private fittedGovernment: number | null | undefined = undefined;

  readonly isMobile = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 992px)')
      .pipe(map((r) => r.matches)),
    { initialValue: window.matchMedia('(max-width: 992px)').matches },
  );
  readonly listOpen = signal(!window.matchMedia('(max-width: 992px)').matches);
  /** "الآن" للوقت النسبي — بيتحدّث كل دقيقة. */
  readonly now = signal(Date.now());

  readonly governments = toSignal(this.api.getGovernments(), { initialValue: [] });

  readonly mapOptions: google.maps.MapOptions = {
    center: DEFAULT_CENTER,
    zoom: 6,
    minZoom: 7,
    // يمنع السحب أو التصغير برة مصر
    restriction: { latLngBounds: EGYPT_BOUNDS, strictBounds: false },
    mapId: GOOGLE_MAPS_MAP_ID,
    gestureHandling: 'greedy',
    clickableIcons: false,
    streetViewControl: false,
    mapTypeControl: false,
    fullscreenControl: true,
    zoomControl: true,
  };

  readonly hasData = computed(() => this.store.drivers().size > 0);
  readonly showInitialLoading = computed(() => this.store.loading() && !this.hasData());
  readonly showBlockingError = computed(() => !!this.store.error() && !this.hasData() && !this.store.loading());
  readonly showEmpty = computed(
    () => !this.store.loading() && !this.store.error() && this.store.visibleDrivers().length === 0,
  );

  constructor() {
    // الفلاتر من الـ URL قبل أي effect، عشان effect الـ URL مايمسحهاش
    this.store.filters.set(paramsToFilters(this.route.snapshot.queryParams));

    // 1) مزامنة الـ markers مع السائقين الظاهرين (برة الـ zone)
    effect(() => {
      const mapRef = this.mapInstance();
      const drivers = this.store.visibleDrivers();
      const selected = this.store.selectedDriverId();
      if (!mapRef || !this.layer || this.mapsError()) return;
      this.zone.runOutsideAngular(() => {
        try {
          this.layer!.sync(drivers, selected);
        } catch (err) {
          // غالباً الـ key اترفض بعد ما الخريطة اتعملت — رسالة الخطأ بتظهر من authError
          console.warn('[DriversMap] تعذر رسم الـ markers', err);
        }
      });
    });

    // 2) fitBounds: أول مرة البيانات توصل، أو لما فلتر المحافظة يتغير — مش مع التحديثات اللايف
    const governmentId = computed(() => this.store.filters().governmentId);
    effect(() => {
      const mapRef = this.mapInstance();
      const version = this.store.loadVersion();
      const gov = governmentId();
      if (!mapRef || version === 0) return;
      if (this.fittedGovernment !== undefined && this.fittedGovernment === gov) return;
      if (untracked(() => this.fitToDrivers(mapRef))) this.fittedGovernment = gov;
    });

    // 3) InfoWindow بيتبع السائق المختار وهو بيتحرك
    effect(() => {
      const d = this.store.selectedDriver();
      const iw = this.infoWindow?.infoWindow;
      if (d && iw) iw.setPosition({ lat: d.lat, lng: d.lng });
    });

    // 4) حفظ الفلاتر في الـ URL
    effect(() => {
      const queryParams = filtersToParams(this.store.filters());
      untracked(() =>
        this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true }),
      );
    });
  }

  ngOnInit(): void {
    this.mapsLoader
      .load()
      .then(() => this.mapsReady.set(true))
      .catch((e: Error) => this.mapsLoadError.set(e.message));

    this.reload();
    void this.hub.start();

    // تحديثات المواقع: بتتجمع كل 500ms برة الـ zone، وبعدين بتتطبق مرة واحدة جوه الـ zone
    this.zone.runOutsideAngular(() => {
      this.hub.locationUpdates$
        .pipe(
          bufferTime(BATCH_MS),
          filter((batch: DriverLocationEvent[]) => batch.length > 0),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe((batch) => this.zone.run(() => this.store.applyLocationEvents(batch)));
    });

    // بعد إعادة الاتصال → refetch كامل (ممكن نكون فوّتنا تحديثات)
    this.hub.reconnected$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reload());

    // تحويل السائقين الواقفين لـ Offline + تحديث الوقت النسبي
    interval(OFFLINE_CHECK_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.now.set(Date.now());
        this.store.markStaleOffline();
      });

    // safety net
    interval(SAFETY_REFETCH_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reload());
  }

  ngOnDestroy(): void {
    this.layer?.destroy();
    this.layer = undefined;
    // الصفحة هي اللي فتحت الـ hub → هي اللي تقفله
    void this.hub.stop();
  }

  // ---------------------------------------------------------------------------

  onMapReady(mapRef: google.maps.Map): void {
    this.zone.runOutsideAngular(() => {
      this.layer = new DriverMarkerLayer(mapRef, (id) => this.zone.run(() => this.selectDriver(id)));
    });
    this.mapInstance.set(mapRef);
  }

  reload(): void {
    this.now.set(Date.now());
    this.store.load().subscribe({ error: () => void 0 });
  }

  reconnectHub(): void {
    void this.hub.reconnect();
  }

  onFiltersChange(patch: Partial<MapFilters>): void {
    this.store.setFilters(patch);
  }

  onStatClick(status: DriverMapStatus | null): void {
    const cur = this.store.filters().statuses;
    const statuses = status == null || (cur.length === 1 && cur[0] === status) ? [] : [status];
    this.store.setFilters({ statuses });
  }

  /** زوم على السائق + فتح الـ InfoWindow بتاعه. */
  selectDriver(id: number): void {
    const d = this.store.drivers().get(id);
    const mapRef = this.mapInstance();
    if (!d) return;
    this.store.select(id);
    this.now.set(Date.now());

    if (mapRef) {
      const pos = { lat: d.lat, lng: d.lng };
      if ((mapRef.getZoom() ?? 0) < DRIVER_ZOOM) mapRef.setZoom(DRIVER_ZOOM);
      mapRef.panTo(pos);
      // نستنى المحتوى يترندر الأول عشان الـ InfoWindow ياخد مقاسه الصح
      setTimeout(() => {
        const cur = this.store.selectedDriver();
        if (!cur || cur.id !== id || !this.infoWindow) return;
        this.infoWindow.infoWindow?.setPosition({ lat: cur.lat, lng: cur.lng });
        this.infoWindow.open(undefined, false);
      });
    }
    if (this.isMobile()) this.listOpen.set(false);
  }

  onInfoWindowClosed(): void {
    this.store.select(null);
  }

  toggleList(): void {
    this.listOpen.update((v) => !v);
  }

  /** @returns true لو فيه سائقين واتعمل fit فعلاً. */
  private fitToDrivers(mapRef: google.maps.Map): boolean {
    const drivers = this.store.visibleDrivers();
    if (!drivers.length) return false;
    if (drivers.length === 1) {
      mapRef.setCenter({ lat: drivers[0].lat, lng: drivers[0].lng });
      mapRef.setZoom(14);
      return true;
    }
    const bounds = new google.maps.LatLngBounds();
    for (const d of drivers) bounds.extend({ lat: d.lat, lng: d.lng });
    mapRef.fitBounds(bounds, 60);
    return true;
  }
}

// ----------------------------- URL <-> filters -------------------------------

function filtersToParams(f: MapFilters): Params {
  return {
    gov: f.governmentId ?? null,
    type: f.carType ?? null,
    status: f.statuses.length ? f.statuses.join(',') : null,
    active: f.isActive == null ? null : f.isActive ? '1' : '0',
    q: f.search || null,
  };
}

function paramsToFilters(p: Params): MapFilters {
  const gov = Number(p['gov']);
  const type = p['type'] as CarType;
  const statuses = String(p['status'] ?? '')
    .split(',')
    .filter((s): s is DriverMapStatus => (DRIVER_STATUSES as readonly string[]).includes(s));
  return {
    ...EMPTY_FILTERS,
    governmentId: Number.isFinite(gov) && gov > 0 ? gov : null,
    carType: CAR_TYPES.includes(type) ? type : null,
    statuses,
    isActive: p['active'] === '1' ? true : p['active'] === '0' ? false : null,
    search: typeof p['q'] === 'string' ? p['q'] : '',
  };
}

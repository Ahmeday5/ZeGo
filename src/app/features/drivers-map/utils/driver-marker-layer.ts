import {
  Cluster,
  ClusterStats,
  MarkerClusterer,
  Renderer,
  SuperClusterAlgorithm,
} from '@googlemaps/markerclusterer';
import { MapDriver, PINK_TYPES, STATUS_AR, VEHICLE_IMAGE } from '../models/drivers-map.models';

const ANIMATION_MS = 800;
/** أقل مسافة (بالمتر تقريباً) عشان نغيّر اتجاه المركبة — يمنع اللف العشوائي من دبدبة الـ GPS. */
const MIN_HEADING_DISTANCE_M = 4;

interface MarkerEntry {
  marker: google.maps.marker.AdvancedMarkerElement;
  root: HTMLDivElement;
  vehicle: HTMLDivElement;
  lat: number;
  lng: number;
  heading: number;
  visualKey: string;
  inCluster: boolean;
  anim?: { fromLat: number; fromLng: number; toLat: number; toLng: number; start: number };
}

/**
 * إدارة الـ markers يدوي بالـ JS API (برة Angular) عشان الأداء مع مئات السائقين:
 * - بنحدّث position/content للـ markers اللي اتغيرت بس.
 * - بنضيف/نشيل من الـ clusterer حسب الفلاتر.
 * - حركة ناعمة 800ms بـ requestAnimationFrame + لف المركبة في اتجاه الحركة.
 *
 * ⚠️ لازم تتنادى من جوه NgZone.runOutsideAngular.
 */
export class DriverMarkerLayer {
  private readonly entries = new Map<number, MarkerEntry>();
  private readonly clusterer: MarkerClusterer;
  private rafId: number | null = null;
  private renderTimer: ReturnType<typeof setTimeout> | null = null;
  private selectedId: number | null = null;

  constructor(
    map: google.maps.Map,
    private readonly onMarkerClick: (driverId: number) => void,
  ) {
    this.clusterer = new MarkerClusterer({
      map,
      markers: [],
      algorithm: new SuperClusterAlgorithm({ radius: 70, maxZoom: 15 }),
      renderer: new ZegoClusterRenderer(),
    });
  }

  sync(drivers: readonly MapDriver[], selectedId: number | null): void {
    const prevSelected = this.selectedId;
    this.selectedId = selectedId;
    const visible = new Set<number>();
    const toAdd: google.maps.marker.AdvancedMarkerElement[] = [];
    let moved = false;

    for (const d of drivers) {
      visible.add(d.id);
      let e = this.entries.get(d.id);
      if (!e) {
        e = this.create(d);
        this.entries.set(d.id, e);
      } else {
        if (e.lat !== d.lat || e.lng !== d.lng) {
          // لو كان مخفي (برة الفلتر) ننقله على طول من غير animation
          this.moveTo(e, d.lat, d.lng, e.inCluster);
          moved = true;
        }
        if (visualKey(d, selectedId) !== e.visualKey) this.applyVisual(e, d, selectedId);
      }
      if (!e.inCluster) {
        e.inCluster = true;
        toAdd.push(e.marker);
      }
    }

    const toRemove: google.maps.marker.AdvancedMarkerElement[] = [];
    for (const [id, e] of this.entries) {
      if (!visible.has(id) && e.inCluster) {
        e.inCluster = false;
        e.anim = undefined;
        toRemove.push(e.marker);
      }
    }

    if (toRemove.length) this.clusterer.removeMarkers(toRemove, true);
    if (toAdd.length) this.clusterer.addMarkers(toAdd, true);

    if (toAdd.length || toRemove.length) {
      this.renderNow();
    } else if (moved || prevSelected !== selectedId) {
      // نعيد حساب الـ clusters بعد ما الحركة تخلص
      this.scheduleRender(ANIMATION_MS + 50);
    }
  }

  destroy(): void {
    if (this.rafId != null) cancelAnimationFrame(this.rafId);
    if (this.renderTimer) clearTimeout(this.renderTimer);
    this.clusterer.clearMarkers(true);
    this.clusterer.setMap(null);
    for (const e of this.entries.values()) {
      google.maps.event.clearInstanceListeners(e.marker);
      e.marker.map = null;
    }
    this.entries.clear();
  }

  // ---------------------------------------------------------------------------

  private create(d: MapDriver): MarkerEntry {
    const root = document.createElement('div');
    const halo = document.createElement('div');
    halo.className = 'dm-halo';
    const vehicle = document.createElement('div');
    vehicle.className = 'dm-vehicle';
    const badge = document.createElement('span');
    badge.className = 'dm-x';
    badge.textContent = '✕';
    root.append(halo, vehicle, badge);

    const marker = new google.maps.marker.AdvancedMarkerElement({
      position: { lat: d.lat, lng: d.lng },
      content: root,
      title: d.name,
      gmpClickable: true,
    });
    marker.addEventListener('gmp-click', () => this.onMarkerClick(d.id));

    const e: MarkerEntry = {
      marker,
      root,
      vehicle,
      lat: d.lat,
      lng: d.lng,
      heading: 0,
      visualKey: '',
      inCluster: false,
    };
    this.applyVisual(e, d, this.selectedId);
    return e;
  }

  private applyVisual(e: MarkerEntry, d: MapDriver, selectedId: number | null): void {
    e.visualKey = visualKey(d, selectedId);
    const selected = d.id === selectedId;
    e.root.className =
      `dm-marker dm-${d.status.toLowerCase()}` +
      (PINK_TYPES.has(d.carType) ? ' dm-pink' : '') +
      (d.isActive ? '' : ' dm-inactive') +
      (selected ? ' dm-selected' : '');
    e.vehicle.style.backgroundImage = `url("${VEHICLE_IMAGE[d.carType] ?? VEHICLE_IMAGE.Car}")`;
    e.marker.title = `${d.name} — ${STATUS_AR[d.status]}`;
    // في رحلة فوق المتاح فوق غير المتصل، والمختار فوق الكل
    e.marker.zIndex = selected ? 1000 : d.status === 'OnTrip' ? 30 : d.status === 'Online' ? 20 : 10;
  }

  private moveTo(e: MarkerEntry, lat: number, lng: number, animate: boolean): void {
    if (approxDistanceM(e.lat, e.lng, lat, lng) >= MIN_HEADING_DISTANCE_M) {
      e.heading = bearing(e.lat, e.lng, lat, lng);
      e.vehicle.style.transform = `rotate(${e.heading}deg)`;
    }

    if (!animate) {
      e.anim = undefined;
      e.marker.position = { lat, lng };
    } else {
      // نبدأ من المكان الحالي الفعلي (لو كان لسه في نص حركة قديمة)
      const cur = currentPosition(e);
      e.anim = { fromLat: cur.lat, fromLng: cur.lng, toLat: lat, toLng: lng, start: performance.now() };
      this.ensureAnimating();
    }
    e.lat = lat;
    e.lng = lng;
  }

  private ensureAnimating(): void {
    if (this.rafId != null) return;
    const step = (now: number) => {
      let active = false;
      for (const e of this.entries.values()) {
        const a = e.anim;
        if (!a) continue;
        const t = Math.min(1, (now - a.start) / ANIMATION_MS);
        const k = easeInOut(t);
        e.marker.position = {
          lat: a.fromLat + (a.toLat - a.fromLat) * k,
          lng: a.fromLng + (a.toLng - a.fromLng) * k,
        };
        if (t >= 1) e.anim = undefined;
        else active = true;
      }
      this.rafId = active ? requestAnimationFrame(step) : null;
    };
    this.rafId = requestAnimationFrame(step);
  }

  private scheduleRender(delay: number): void {
    if (this.renderTimer) clearTimeout(this.renderTimer);
    this.renderTimer = setTimeout(() => this.renderNow(), delay);
  }

  private renderNow(): void {
    if (this.renderTimer) {
      clearTimeout(this.renderTimer);
      this.renderTimer = null;
    }
    this.clusterer.render();
  }
}

/** شكل الـ cluster بألوان البراند. */
class ZegoClusterRenderer implements Renderer {
  render(cluster: Cluster, _stats: ClusterStats, _map: google.maps.Map) {
    const count = cluster.count;
    const size = count < 10 ? 38 : count < 50 ? 46 : count < 200 ? 54 : 62;
    const el = document.createElement('div');
    el.className = 'dm-cluster';
    el.style.width = el.style.height = `${size}px`;
    el.textContent = String(count);
    return new google.maps.marker.AdvancedMarkerElement({
      position: cluster.position,
      content: el,
      title: `${count} سائق`,
      zIndex: 2000 + count,
    });
  }
}

function visualKey(d: MapDriver, selectedId: number | null): string {
  return `${d.status}|${d.carType}|${d.isActive ? 1 : 0}|${d.id === selectedId ? 1 : 0}`;
}

function currentPosition(e: MarkerEntry): { lat: number; lng: number } {
  const p = e.marker.position;
  if (!p) return { lat: e.lat, lng: e.lng };
  if (p instanceof google.maps.LatLng) return { lat: p.lat(), lng: p.lng() };
  return { lat: Number(p.lat), lng: Number(p.lng) };
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

const toRad = (x: number) => (x * Math.PI) / 180;

function bearing(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const p1 = toRad(lat1);
  const p2 = toRad(lat2);
  const dl = toRad(lng2 - lng1);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function approxDistanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const x = toRad(lng2 - lng1) * Math.cos(toRad((lat1 + lat2) / 2));
  const y = toRad(lat2 - lat1);
  return Math.sqrt(x * x + y * y) * 6_371_000;
}

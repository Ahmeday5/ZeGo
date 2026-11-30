export type CarType = 'Car' | 'Motorcycle' | 'Delivery' | 'PinkCar' | 'PinkMotorcycle';
export type DriverMapStatus = 'Online' | 'OnTrip' | 'Offline';
export type TripLiveStatus = 'OfferAccepted' | 'DriverArrived' | 'InProgress';
export type HubConnectionState = 'connected' | 'reconnecting' | 'disconnected';

export interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
}

export interface MapDriver {
  id: number;
  name: string;
  phone?: string;
  carType: CarType;
  carModel?: string;
  carNumber?: string;
  carColor?: string;
  gender?: string;
  isActive: boolean;
  governmentId: number | null;
  governmentName?: string | null;
  profileImageUrl?: string | null;
  lat: number;
  lng: number;
  lastLocationUpdate: string | null;
  status: DriverMapStatus;
  currentTripId: number | null;
  currentTripStatus: TripLiveStatus | null;
}

export interface DriversMapResponse {
  totalCount: number;
  onlineCount: number;
  onTripCount: number;
  offlineCount: number;
  drivers: MapDriver[];
}

export type DriverLocationEvent = Omit<
  MapDriver,
  'phone' | 'carModel' | 'carNumber' | 'carColor' | 'gender' | 'governmentName' | 'profileImageUrl'
>;

export interface MapFilters {
  governmentId: number | null;
  carType: CarType | null;
  /** فاضي = الكل */
  statuses: DriverMapStatus[];
  isActive: boolean | null;
  search: string;
}

export interface MapStats {
  total: number;
  online: number;
  onTrip: number;
  offline: number;
}

export const EMPTY_FILTERS: MapFilters = {
  governmentId: null,
  carType: null,
  statuses: [],
  isActive: null,
  search: '',
};

export const CAR_TYPES: readonly CarType[] = ['Car', 'Motorcycle', 'Delivery', 'PinkCar', 'PinkMotorcycle'];
export const DRIVER_STATUSES: readonly DriverMapStatus[] = ['Online', 'OnTrip', 'Offline'];

export const CAR_TYPE_AR: Record<CarType, string> = {
  Car: 'عربية',
  Motorcycle: 'موتوسيكل',
  Delivery: 'توصيل',
  PinkCar: 'عربية بينك',
  PinkMotorcycle: 'موتوسيكل بينك',
};

export const STATUS_AR: Record<DriverMapStatus, string> = {
  Online: 'متاح',
  OnTrip: 'في رحلة',
  Offline: 'غير متصل',
};

export const TRIP_STATUS_AR: Record<TripLiveStatus, string> = {
  OfferAccepted: 'تم قبول العرض',
  DriverArrived: 'السائق وصل',
  InProgress: 'الرحلة جارية',
};

export const STATUS_COLOR: Record<DriverMapStatus, string> = {
  Online: '#16a34a',
  OnTrip: '#2563eb',
  Offline: '#9ca3af',
};

/** صورة كل نوع مركبة (منظر من فوق، المقدمة لفوق). */
export const VEHICLE_IMAGE: Record<CarType, string> = {
  Car: 'assets/img/vehicles/car.png',
  Motorcycle: 'assets/img/vehicles/motorcycle.png',
  Delivery: 'assets/img/vehicles/delivery.png',
  PinkCar: 'assets/img/vehicles/pink-car.png',
  PinkMotorcycle: 'assets/img/vehicles/pink-motorcycle.png',
};

export const PINK_TYPES: ReadonlySet<CarType> = new Set<CarType>(['PinkCar', 'PinkMotorcycle']);

/** ترتيب القائمة: في رحلة ← متاح ← غير متصل */
export const STATUS_ORDER: Record<DriverMapStatus, number> = { OnTrip: 0, Online: 1, Offline: 2 };

/** بعد المدة دي من غير تحديث موقع، السائق (لو مش في رحلة) يعتبر غير متصل. */
export const OFFLINE_AFTER_MS = 30 * 60_000;

/** تحويل تاريخ UTC من السيرفر لـ ms — لو جه من غير Z/offset بنعتبره UTC (مش local). */
export function parseUtc(value: string | null | undefined): number {
  if (!value) return NaN;
  const iso = /[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}Z`;
  return Date.parse(iso);
}

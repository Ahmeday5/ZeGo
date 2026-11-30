/** عنوان الـ API الأساسي — مصدر واحد للحقيقة تستخدمه كل الـ services. */
export const API_BASE_URL = 'https://zego.premiumasp.net';

/** عنوان الـ SignalR Hub الخاص بالرحلات وتحديثات مواقع السائقين. */
export const TRIP_HUB_URL = `${API_BASE_URL}/hubs/trip`;

/**
 * مفتاح Google Maps JavaScript API.
 * ⚠️ لازم تحط المفتاح الحقيقي هنا (مع تفعيل Maps JavaScript API عليه وتقييده بدومين الداشبورد).
 */
export const GOOGLE_MAPS_API_KEY = 'AIzaSyALJ-dR8NJ3_e897BOz8VNJ_QO_WcR5S2U';

/**
 * Map ID مطلوب عشان الـ Advanced Markers تشتغل.
 * 'DEMO_MAP_ID' بيشتغل للتجربة، وفي الإنتاج اعمل Map ID من Google Cloud Console وحطه هنا.
 */
export const GOOGLE_MAPS_MAP_ID = '83b5800952072408aecb4bb0';

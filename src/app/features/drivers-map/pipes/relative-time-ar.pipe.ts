import { Pipe, PipeTransform } from '@angular/core';
import { parseUtc } from '../models/drivers-map.models';

/**
 * وقت نسبي بالعربي من تاريخ UTC: "منذ لحظات" / "منذ دقيقتين" / "منذ 5 دقائق" ...
 * pure — ابعتله `now` كـ argument تاني عشان يتحدّث دورياً.
 */
@Pipe({ name: 'relativeTimeAr', standalone: true })
export class RelativeTimeArPipe implements PipeTransform {
  transform(value: string | null | undefined, now: number = Date.now()): string {
    if (!value) return '—';
    const t = parseUtc(value);
    if (isNaN(t)) return '—';

    const sec = Math.max(0, Math.round((now - t) / 1000));
    if (sec < 45) return 'منذ لحظات';
    const min = Math.round(sec / 60);
    if (min < 60) return `منذ ${plural(min, 'دقيقة', 'دقيقتين', 'دقائق')}`;
    const hr = Math.round(min / 60);
    if (hr < 24) return `منذ ${plural(hr, 'ساعة', 'ساعتين', 'ساعات')}`;
    const day = Math.round(hr / 24);
    if (day < 30) return `منذ ${plural(day, 'يوم', 'يومين', 'أيام')}`;
    const month = Math.round(day / 30);
    if (month < 12) return `منذ ${plural(month, 'شهر', 'شهرين', 'شهور')}`;
    return `منذ ${plural(Math.round(month / 12), 'سنة', 'سنتين', 'سنوات')}`;
  }
}

function plural(n: number, one: string, two: string, few: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${one}`;
}

import { Pipe, PipeTransform } from '@angular/core';

/** يطابق أي لاحقة منطقة زمنية صريحة: Z أو +02:00 أو -0500. */
const HAS_TIMEZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * يحوّل تاريخًا قادمًا من الـ backend بتوقيت UTC إلى `Date` صحيح،
 * ليعرضه `DatePipe` بعد ذلك بتوقيت الجهاز المحلي.
 *
 * لو وصل التاريخ بدون لاحقة منطقة زمنية (سلوك شائع في ASP.NET مع DateTime)
 * يعامله المتصفح كتوقيت محلي فيظهر بفارق ساعات — لذلك نعتبره UTC صراحةً.
 *
 * الاستخدام: {{ item.createdAt | utcDate | date: 'dd/MM/yyyy hh:mm a' }}
 */
export function parseUtcDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;

  const normalized = HAS_TIMEZONE.test(value) ? value : `${value}Z`;
  const date = new Date(normalized);
  return isNaN(date.getTime()) ? null : date;
}

@Pipe({ name: 'utcDate', standalone: true })
export class UtcDatePipe implements PipeTransform {
  transform(value: string | Date | null | undefined): Date | null {
    return parseUtcDate(value);
  }
}

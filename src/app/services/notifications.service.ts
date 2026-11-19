import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';

import { API_BASE_URL } from '../core/constants/api.const';
import { NOTIFICATION_LIMITS } from '../core/constants/notification.const';
import { ApiResponse } from '../types/pricing.type';
import {
  NotificationHistoryQuery,
  NotificationSection,
  PagedResult,
  SendNotificationRequest,
  SendNotificationResult,
  SentNotification,
} from '../types/notification.type';

/**
 * طبقة الوصول لبيانات إشعارات الأقسام.
 *
 * كل الأخطاء تخرج كـ `Error` رسالته جاهزة للعرض للمستخدم:
 * رسالة الـ backend (`message`) تُعرض كما هي، ونستخدم رسالة احتياطية فقط لو لم يرسل الـ backend رسالة.
 * التوكن يُضاف تلقائيًا عبر authInterceptor.
 */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE_URL}/api/Dashboard/notifications`;

  getSections(): Observable<NotificationSection[]> {
    return this.http.get<ApiResponse<NotificationSection[]>>(`${this.endpoint}/sections`).pipe(
      map((res) => res.data ?? []),
      catchError((error) => this.fail(error, 'تعذّر تحميل أقسام الإشعارات')),
    );
  }

  send(request: SendNotificationRequest): Observable<SendNotificationResult> {
    return this.http.post<ApiResponse<SentNotification>>(`${this.endpoint}/send`, request).pipe(
      map((res) => ({ message: res.message, notification: res.data })),
      catchError((error) => this.fail(error, 'فشل إرسال الإشعار')),
    );
  }

  getHistory(query: NotificationHistoryQuery): Observable<PagedResult<SentNotification>> {
    const pageSize = Math.min(Math.max(1, query.pageSize), NOTIFICATION_LIMITS.maxPageSize);
    const params = new HttpParams()
      .set('governmentId', query.governmentId)
      .set('audience', query.audience)
      .set('pageIndex', Math.max(1, query.pageIndex))
      .set('pageSize', pageSize);

    return this.http.get<ApiResponse<PagedResult<SentNotification>>>(this.endpoint, { params }).pipe(
      map(
        (res) =>
          res.data ?? { pageIndex: query.pageIndex, pageSize, count: 0, data: [] },
      ),
      catchError((error) => this.fail(error, 'تعذّر تحميل سجل الإشعارات')),
    );
  }

  private fail(error: unknown, fallback: string): Observable<never> {
    console.error(`[NotificationsService] ${fallback}:`, error);
    return throwError(() => new Error(this.toUserMessage(error, fallback)));
  }

  private toUserMessage(error: unknown, fallback: string): string {
    if (!(error instanceof HttpErrorResponse)) return fallback;
    if (error.status === 0) return 'فشل الاتصال بالخادم. تحقق من الشبكة.';

    const backendMessage = error.error?.message;
    if (typeof backendMessage === 'string' && backendMessage.trim()) return backendMessage;

    if (error.status === 403) return 'ليس لديك صلاحية لتنفيذ هذه العملية.';
    return fallback;
  }
}

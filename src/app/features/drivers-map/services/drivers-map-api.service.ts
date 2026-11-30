import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { API_BASE_URL } from '../../../core/constants/api.const';
import { ApiService } from '../../../services/api.service';
import { Government } from '../../../types/government.type';
import { ApiResponse, DriversMapResponse } from '../models/drivers-map.models';

@Injectable({ providedIn: 'root' })
export class DriversMapApiService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiService);

  /** بنجيب كل السائقين من غير params — الفلترة على الفرونت عشان تتطبق على التحديثات اللايف كمان. */
  getDriversMap(): Observable<DriversMapResponse> {
    return this.http
      .get<ApiResponse<DriversMapResponse>>(`${API_BASE_URL}/api/Dashboard/drivers/map`)
      .pipe(
        map((r) => r.data),
        catchError((err: HttpErrorResponse) =>
          throwError(() => new Error(err?.error?.message || 'تعذر تحميل مواقع السائقين')),
        ),
      );
  }

  /** المحافظات — بنستخدم نفس الـ cache الموجود في ApiService. */
  getGovernments(): Observable<Government[]> {
    return this.api.getGovernments();
  }
}

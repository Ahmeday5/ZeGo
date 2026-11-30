import { Injectable, NgZone, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import * as signalR from '@microsoft/signalr';
import { TRIP_HUB_URL } from '../../../core/constants/api.const';
import { AuthService } from '../../../services/auth.service';
import { DriverLocationEvent, HubConnectionState } from '../models/drivers-map.models';

const RETRY_AFTER_FAILED_START_MS = 10_000;

@Injectable({ providedIn: 'root' })
export class DriverHubService {
  private hub?: signalR.HubConnection;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private readonly zone = inject(NgZone);
  private readonly auth = inject(AuthService);

  readonly connectionState = signal<HubConnectionState>('disconnected');
  readonly locationUpdates$ = new Subject<DriverLocationEvent>();
  readonly reconnected$ = new Subject<void>();

  async start(): Promise<void> {
    if (this.hub) return;

    const hub = new signalR.HubConnectionBuilder()
      .withUrl(TRIP_HUB_URL, {
        // التوثيق بالتوكن مش بالكوكيز → مش محتاجين credentials.
        // لو سيبناها true (الافتراضي) المتصفح بيرفض رد السيرفر لأن CORS عنده Allow-Origin: *
        withCredentials: false,
        // السيرفر بيقرأ التوكن من access_token في الـ query string.
        // لو التوكن خلص بنجدده الأول عشان نبعت أحدث واحد.
        accessTokenFactory: async () => {
          if (this.auth.isTokenExpired()) {
            try {
              await this.auth.refresh();
            } catch {
              /* الـ AuthService هيعمل logout لو الـ refresh فشل */
            }
          }
          return this.auth.getToken() ?? '';
        },
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();
    this.hub = hub;

    // الـ events بتيجي كتير → بنستقبلها برة الـ Angular zone (الـ page بتعمل batching).
    this.zone.runOutsideAngular(() => {
      hub.on('DriverLocationUpdated', (e: DriverLocationEvent) => this.locationUpdates$.next(e));
    });
    hub.onreconnecting(() => this.zone.run(() => this.connectionState.set('reconnecting')));
    hub.onreconnected(() =>
      this.zone.run(() => {
        this.connectionState.set('connected');
        this.reconnected$.next();
      }),
    );
    hub.onclose(() =>
      this.zone.run(() => {
        this.connectionState.set('disconnected');
        // لو اتقفل لوحده (مش احنا اللي قفلناه) بعد ما الـ auto-reconnect استسلم → نحاول تاني.
        if (this.hub === hub) this.scheduleRetry(hub);
      }),
    );

    await this.connect(hub);
  }

  /** إعادة الاتصال يدوي (زرار "إعادة الاتصال"). */
  async reconnect(): Promise<void> {
    if (!this.hub) return this.start();
    if (this.hub.state === signalR.HubConnectionState.Disconnected) {
      clearTimeout(this.retryTimer);
      await this.connect(this.hub);
      if (this.connectionState() === 'connected') this.reconnected$.next();
    }
  }

  async stop(): Promise<void> {
    clearTimeout(this.retryTimer);
    const hub = this.hub;
    this.hub = undefined;
    this.connectionState.set('disconnected');
    await hub?.stop();
  }

  private async connect(hub: signalR.HubConnection): Promise<void> {
    try {
      this.connectionState.set('reconnecting');
      // الـ WebSocket بيتفتح برة الـ zone عشان رسايله ماتعملش change detection
      await this.zone.runOutsideAngular(() => hub.start());
      if (this.hub !== hub) return; // اتعمل stop أثناء الاتصال
      this.connectionState.set('connected');
    } catch (err) {
      console.warn('[DriverHub] فشل الاتصال بالـ hub', err);
      if (this.hub !== hub) return;
      this.connectionState.set('disconnected');
      this.scheduleRetry(hub);
    }
  }

  private scheduleRetry(hub: signalR.HubConnection): void {
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(async () => {
      if (this.hub !== hub || hub.state !== signalR.HubConnectionState.Disconnected) return;
      await this.connect(hub);
      if (this.connectionState() === 'connected') this.reconnected$.next();
    }, RETRY_AFTER_FAILED_START_MS);
  }
}

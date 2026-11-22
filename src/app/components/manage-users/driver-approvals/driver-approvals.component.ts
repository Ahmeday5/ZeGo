import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, finalize, map, of, switchMap, tap } from 'rxjs';

import { ApiService } from '../../../services/api.service';
import { ConfirmService } from '../../../shared/confirm-dialog/confirm.service';
import { ImageLightboxComponent } from '../../../shared/image-lightbox/image-lightbox.component';
import { ToastService } from '../../../shared/toast/toast.service';
import { toCssColor } from '../../../shared/utils/color.util';
import { DriverDetail } from '../../../types/driver.type';
import { carTypeLabel, genderLabel } from '../../../types/lookup.type';
import { AddPricingResponse } from '../../../types/pricing.type';
import { WalletModalComponent } from '../../wallet-modal/wallet-modal.component';
import { DocumentCardComponent } from './document-card/document-card.component';
import {
  buildDriverDocuments,
  buildGallery,
  getUploadProgress,
  normalizeDate,
  ratingStars,
  validImageUrl,
} from './driver-details.model';
import { ProfitPercentageDialogComponent } from './profit-percentage-dialog/profit-percentage-dialog.component';

type LoadState = 'loading' | 'ready' | 'error';
type DriverAction = 'activate' | 'deactivate';
type LoadResult = { ok: true; driver: DriverDetail } | { ok: false; message: string };

const DRIVERS_LIST_URL = '/manage-users/list-driver';

const CAR_TYPE_ICONS: Record<string, string> = {
  Car: 'fa-solid fa-car',
  PinkCar: 'fa-solid fa-car',
  Motorcycle: 'fa-solid fa-motorcycle',
  PinkMotorcycle: 'fa-solid fa-motorcycle',
  Delivery: 'fa-solid fa-truck-fast',
};

/** صفحة تفاصيل الكابتن (container): تحميل البيانات، الإجراءات، وتنسيق المكوّنات الفرعية. */
@Component({
  selector: 'app-driver-approvals',
  standalone: true,
  imports: [
    DecimalPipe,
    DocumentCardComponent,
    ImageLightboxComponent,
    ProfitPercentageDialogComponent,
    WalletModalComponent,
  ],
  templateUrl: './driver-approvals.component.html',
  styleUrl: './driver-approvals.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriverApprovalsComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  readonly carTypeLabel = carTypeLabel;
  readonly genderLabel = genderLabel;

  /*** state ***/
  readonly driver = signal<DriverDetail | null>(null);
  readonly loadState = signal<LoadState>('loading');
  readonly errorMessage = signal('');
  readonly pendingAction = signal<DriverAction | null>(null);
  readonly profitDialogOpen = signal(false);
  readonly savingProfit = signal(false);
  readonly walletOpen = signal(false);
  readonly lightboxIndex = signal<number | null>(null);

  /*** derived ***/
  readonly documents = computed(() => {
    const d = this.driver();
    return d ? buildDriverDocuments(d) : [];
  });
  readonly gallery = computed(() => {
    const d = this.driver();
    return d ? buildGallery(d, this.documents()) : [];
  });
  readonly uploadProgress = computed(() => getUploadProgress(this.documents()));
  readonly profileImage = computed(() => validImageUrl(this.driver()?.driverProfile));
  readonly carImage = computed(() => validImageUrl(this.driver()?.carImgUrl));
  readonly carColor = computed(() => toCssColor(this.driver()?.carColor));
  readonly stars = computed(() => ratingStars(this.driver()?.averageRating));
  readonly joinedAt = computed(() => normalizeDate(this.driver()?.createdAt));
  readonly initials = computed(() =>
    (this.driver()?.name ?? '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join(''),
  );
  readonly carTypeIcon = computed(
    () => CAR_TYPE_ICONS[this.driver()?.carType ?? ''] ?? 'fa-solid fa-car-side',
  );
  /** رقم واتساب دولي: 01xxxxxxxxx → 201xxxxxxxxx */
  readonly whatsappNumber = computed(() => {
    const digits = (this.driver()?.phone ?? '').replace(/\D/g, '');
    if (/^01\d{9}$/.test(digits)) return `2${digits}`;
    return digits.length >= 10 ? digits : null;
  });

  private driverId: number | null = null;
  private readonly load$ = new Subject<{ id: number; silent: boolean }>();

  constructor() {
    this.load$
      .pipe(
        tap(({ silent }) => {
          if (!silent) this.loadState.set('loading');
        }),
        // switchMap: التنقل بين كباتن مختلفين يلغي الطلب القديم فلا تظهر بيانات كابتن غلط.
        switchMap(({ id, silent }) =>
          this.api.getDriverDetails(id).pipe(
            map((driver): LoadResult => ({ ok: true, driver })),
            catchError((err: Error) => of<LoadResult>({ ok: false, message: err.message })),
            map((result) => ({ result, silent })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ result, silent }) => this.applyLoadResult(result, silent));

    this.route.paramMap
      .pipe(
        map((params) => Number(params.get('id'))),
        takeUntilDestroyed(),
      )
      .subscribe((id) => {
        if (!Number.isInteger(id) || id <= 0) {
          this.errorMessage.set('رقم الكابتن في الرابط غير صالح.');
          this.loadState.set('error');
          return;
        }
        this.driverId = id;
        this.lightboxIndex.set(null);
        this.load$.next({ id, silent: false });
      });
  }

  /*** navigation ***/

  retry(): void {
    if (this.driverId) this.load$.next({ id: this.driverId, silent: false });
  }

  backToList(): void {
    this.router.navigate([DRIVERS_LIST_URL]);
  }

  /*** images ***/

  openImage(url: string | null): void {
    if (!url) return;
    const index = this.gallery().findIndex((img) => img.url === url);
    if (index >= 0) this.lightboxIndex.set(index);
  }

  /*** actions ***/

  async toggleActivation(): Promise<void> {
    const driver = this.driver();
    if (!driver || this.pendingAction()) return;

    const activate = !driver.isActive;
    const confirmed = await this.confirm.ask(
      activate
        ? {
            title: 'تفعيل الكابتن',
            message: `سيتمكن ${driver.name} من استقبال الرحلات فور التفعيل. هل تريد المتابعة؟`,
            variant: 'success',
            icon: 'fa-user-check',
            confirmText: 'نعم، تفعيل',
          }
        : {
            title: 'حظر الكابتن',
            message: `لن يتمكن ${driver.name} من استقبال أي رحلات بعد الحظر. هل أنت متأكد؟`,
            variant: 'danger',
            icon: 'fa-ban',
            confirmText: 'نعم، حظر',
          },
    );
    if (!confirmed) return;

    this.pendingAction.set(activate ? 'activate' : 'deactivate');
    const request$: Observable<string> = activate
      ? this.api.activateDriver(driver.id)
      : this.api.deactivateDriver(driver.id);

    request$
      .pipe(
        finalize(() => this.pendingAction.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.toast.success(activate ? 'تم تفعيل الكابتن بنجاح' : 'تم حظر الكابتن بنجاح', driver.name);
          this.driver.update((d) => (d ? { ...d, isActive: activate } : d));
          this.refreshSilently();
        },
        error: (err: Error) => this.toast.error(err.message, activate ? 'فشل التفعيل' : 'فشل الحظر'),
      });
  }

  saveProfitPercentage(percentage: number): void {
    const driver = this.driver();
    if (!driver || this.savingProfit()) return;

    this.savingProfit.set(true);
    this.api
      .updatePercentage(driver.id, percentage)
      .pipe(
        finalize(() => this.savingProfit.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (res) => {
          if (!res.success) {
            this.toast.error(res.message || 'فشل تحديث النسبة', 'خطأ');
            return;
          }
          this.toast.success(`تم تحديث نسبة الربح إلى ${percentage}% بنجاح`, driver.name);
          this.driver.update((d) => (d ? { ...d, profitPercentage: percentage } : d));
          this.profitDialogOpen.set(false);
        },
        error: (err: AddPricingResponse) =>
          this.toast.error(err?.message || 'حدث خطأ أثناء تحديث النسبة', 'خطأ'),
      });
  }

  onWalletAdjusted(): void {
    this.refreshSilently();
  }

  async copy(value: string | null | undefined, label: string): Promise<void> {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      this.toast.success(`تم نسخ ${label}`, undefined, 2000);
    } catch {
      this.toast.error('تعذّر النسخ — انسخه يدويًا', undefined, 3000);
    }
  }

  /*** internals ***/

  private refreshSilently(): void {
    if (this.driverId) this.load$.next({ id: this.driverId, silent: true });
  }

  private applyLoadResult(result: LoadResult, silent: boolean): void {
    if (result.ok) {
      this.driver.set(result.driver);
      this.loadState.set('ready');
      return;
    }
    if (silent && this.driver()) {
      // البيانات الحالية تفضل ظاهرة؛ نبلّغ المستخدم بس إن التحديث فشل.
      this.toast.warning('تعذّر تحديث بيانات الكابتن — المعروض قد لا يكون الأحدث.');
      return;
    }
    this.errorMessage.set(result.message);
    this.loadState.set('error');
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnChanges,
  SimpleChanges,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, of, switchMap, tap } from 'rxjs';

import { NOTIFICATION_LIMITS } from '../../../core/constants/notification.const';
import { PaginationComponent } from '../../../layout/pagination/pagination.component';
import { UtcDatePipe } from '../../../pipes/utc-date.pipe';
import { NotificationsService } from '../../../services/notifications.service';
import {
  NotificationHistoryQuery,
  NotificationSection,
  PagedResult,
  SentNotification,
} from '../../../types/notification.type';

type HistoryResult =
  | { ok: true; page: PagedResult<SentNotification> }
  | { ok: false; message: string };

/** سجل الإشعارات المُرسلة لقسم واحد فقط (مفلتر بـ governmentId + audience الخاصين به). */
@Component({
  selector: 'app-notification-history',
  standalone: true,
  imports: [DatePipe, DecimalPipe, UtcDatePipe, PaginationComponent],
  templateUrl: './notification-history.component.html',
  styleUrl: './notification-history.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationHistoryComponent implements OnChanges {
  private readonly notifications = inject(NotificationsService);

  @Input({ required: true }) section!: NotificationSection;

  readonly pageSizeOptions = NOTIFICATION_LIMITS.pageSizeOptions;

  readonly items = signal<SentNotification[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly currentPage = signal(1);
  readonly pageSize = signal<number>(NOTIFICATION_LIMITS.defaultPageSize);
  readonly totalCount = signal(0);
  readonly totalPages = computed(() => Math.ceil(this.totalCount() / this.pageSize()));

  /** كل طلب جديد يلغي السابق (switchMap) — فلا تظهر أبدًا بيانات قسم/صفحة قديمة بعد التبديل السريع. */
  private readonly query$ = new Subject<NotificationHistoryQuery>();

  constructor() {
    this.query$
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap((query) =>
          this.notifications.getHistory(query).pipe(
            map((page): HistoryResult => ({ ok: true, page })),
            catchError((err: Error) => of<HistoryResult>({ ok: false, message: err.message })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.loading.set(false);
        if (result.ok) {
          this.items.set(result.page.data ?? []);
          this.totalCount.set(result.page.count ?? 0);
        } else {
          this.items.set([]);
          this.totalCount.set(0);
          this.error.set(result.message);
        }
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['section'];
    // تحديث عدادات نفس القسم لا يستدعي إعادة تحميل السجل؛ تغيير القسم فقط هو ما يفعل.
    if (change && change.previousValue?.key !== change.currentValue?.key) {
      this.items.set([]);
      this.totalCount.set(0);
      this.load(1);
    }
  }

  /** إعادة تحميل السجل (يستدعيها الأب بعد إرسال إشعار جديد). */
  reload(page = 1): void {
    this.load(page);
  }

  onPageChange(page: number): void {
    this.load(page);
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(Math.min(size, NOTIFICATION_LIMITS.maxPageSize));
    this.load(1);
  }

  rowNumber(index: number): number {
    return (this.currentPage() - 1) * this.pageSize() + index + 1;
  }

  private load(page: number): void {
    if (!this.section) return;
    this.currentPage.set(page);
    this.query$.next({
      governmentId: this.section.governmentId,
      audience: this.section.audience,
      pageIndex: page,
      pageSize: this.pageSize(),
    });
  }
}

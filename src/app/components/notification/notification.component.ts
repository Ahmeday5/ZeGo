import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';

import { NotificationsService } from '../../services/notifications.service';
import { NotificationSection, NotificationSectionKey } from '../../types/notification.type';
import { NotificationComposerComponent } from './composer/notification-composer.component';
import { NotificationHistoryComponent } from './history/notification-history.component';
import { NotificationSectionTabsComponent } from './section-tabs/notification-section-tabs.component';

const SECTION_QUERY_PARAM = 'section';

/**
 * صفحة الإشعارات (container): تحمّل الأقسام وتدير القسم المفتوح،
 * وتنسّق بين فورم الإرسال وسجل القسم. كل قسم معزول تمامًا بـ governmentId + audience الخاصين به.
 */
@Component({
  selector: 'app-notification',
  standalone: true,
  imports: [NotificationSectionTabsComponent, NotificationComposerComponent, NotificationHistoryComponent],
  templateUrl: './notification.component.html',
  styleUrl: './notification.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationComponent implements OnInit {
  private readonly notifications = inject(NotificationsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild(NotificationHistoryComponent) private history?: NotificationHistoryComponent;

  readonly sections = signal<NotificationSection[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  /** true أثناء إرسال إشعار — يقفل التبديل بين الأقسام. */
  readonly sending = signal(false);

  private readonly selectedKey = signal<NotificationSectionKey | null>(
    this.route.snapshot.queryParamMap.get(SECTION_QUERY_PARAM),
  );

  /** القسم المفتوح؛ لو المفتاح المطلوب غير موجود (رابط قديم مثلًا) نفتح أول قسم. */
  readonly activeSection = computed<NotificationSection | null>(() => {
    const sections = this.sections();
    return sections.find((s) => s.key === this.selectedKey()) ?? sections[0] ?? null;
  });

  ngOnInit(): void {
    this.loadSections();
  }

  loadSections(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.notifications
      .getSections()
      .pipe(
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (sections) => {
          this.sections.set(sections);
          this.syncUrl();
        },
        error: (err: Error) => this.loadError.set(err.message),
      });
  }

  selectSection(key: NotificationSectionKey): void {
    if (this.sending()) return;
    this.selectedKey.set(key);
    this.syncUrl();
  }

  /** بعد نجاح الإرسال: نحدّث العدادات (بدون إخفاء الواجهة) ونعيد تحميل سجل القسم. */
  onNotificationSent(): void {
    this.history?.reload(1);
    this.refreshSectionsSilently();
  }

  private refreshSectionsSilently(): void {
    this.notifications
      .getSections()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (sections) => this.sections.set(sections),
        // البيانات الحالية تبقى معروضة؛ فشل التحديث الصامت لا يستدعي إزعاج المستخدم.
        error: () => undefined,
      });
  }

  private syncUrl(): void {
    const key = this.activeSection()?.key ?? null;
    if (!key || this.route.snapshot.queryParamMap.get(SECTION_QUERY_PARAM) === key) return;

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [SECTION_QUERY_PARAM]: key },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}

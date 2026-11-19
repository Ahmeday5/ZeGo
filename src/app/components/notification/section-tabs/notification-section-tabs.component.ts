import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';

import { AUDIENCE_PRESENTATION } from '../../../core/constants/notification.const';
import { UtcDatePipe } from '../../../pipes/utc-date.pipe';
import { NotificationSection, NotificationSectionKey } from '../../../types/notification.type';

/** كروت الأقسام — مكوّن عرض فقط (presentational): لا يعرف شيئًا عن الـ API. */
@Component({
  selector: 'app-notification-section-tabs',
  standalone: true,
  imports: [DatePipe, DecimalPipe, UtcDatePipe],
  templateUrl: './notification-section-tabs.component.html',
  styleUrl: './notification-section-tabs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationSectionTabsComponent {
  @Input({ required: true }) sections: NotificationSection[] = [];
  @Input() activeKey: NotificationSectionKey | null = null;
  /** يمنع التبديل بين الأقسام (مثلًا أثناء إرسال إشعار). */
  @Input() disabled = false;

  @Output() readonly sectionSelect = new EventEmitter<NotificationSectionKey>();

  readonly audience = AUDIENCE_PRESENTATION;

  select(section: NotificationSection): void {
    if (this.disabled || section.key === this.activeKey) return;
    this.sectionSelect.emit(section.key);
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';

import { AUDIENCE_PRESENTATION, NOTIFICATION_LIMITS } from '../../../core/constants/notification.const';
import { NotificationsService } from '../../../services/notifications.service';
import { ConfirmService } from '../../../shared/confirm-dialog/confirm.service';
import { ToastService } from '../../../shared/toast/toast.service';
import { NotificationSection, SentNotification } from '../../../types/notification.type';

/** يرفض القيم المكوّنة من مسافات فقط (Validators.required لا يكتشفها). */
function notBlank(control: AbstractControl<string>): ValidationErrors | null {
  return control.value?.trim() ? null : { required: true };
}

/** فورم إرسال إشعار لقسم واحد. governmentId و audience يُؤخذان من القسم المفتوح فقط. */
@Component({
  selector: 'app-notification-composer',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe],
  templateUrl: './notification-composer.component.html',
  styleUrl: './notification-composer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationComposerComponent implements OnChanges {
  private readonly notifications = inject(NotificationsService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  @Input({ required: true }) section!: NotificationSection;

  /** يُطلق بعد نجاح الإرسال ليحدّث الأب العدادات والسجل. */
  @Output() readonly sent = new EventEmitter<SentNotification>();
  /** حالة الإرسال — يستخدمها الأب لقفل التبديل بين الأقسام أثناء الإرسال. */
  @Output() readonly busyChange = new EventEmitter<boolean>();

  readonly limits = NOTIFICATION_LIMITS;
  readonly audience = AUDIENCE_PRESENTATION;
  readonly submitting = signal(false);

  readonly form = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(NOTIFICATION_LIMITS.titleMaxLength)],
    }),
    body: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(NOTIFICATION_LIMITS.bodyMaxLength)],
    }),
  });

  get hasRecipients(): boolean {
    return this.section.reachableUsersCount > 0;
  }

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['section'];
    // نفرّغ المسودة فقط عند الانتقال لقسم مختلف — وليس عند تحديث عدادات نفس القسم —
    // حتى لا تُرسل رسالة كُتبت لقسم إلى قسم آخر بالخطأ.
    if (change && !change.firstChange && change.previousValue?.key !== change.currentValue?.key) {
      this.resetForm();
    }
  }

  isInvalid(control: 'title' | 'body'): boolean {
    const c = this.form.controls[control];
    return c.invalid && (c.touched || c.dirty);
  }

  async submit(): Promise<void> {
    if (this.submitting() || !this.hasRecipients) return;

    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    // نثبّت القسم والقيم لحظة الضغط، حتى لا يتأثر الطلب بأي تغيير يحدث أثناء نافذة التأكيد.
    const section = this.section;
    const title = this.form.controls.title.value.trim();
    const body = this.form.controls.body.value.trim();

    const confirmed = await this.confirm.ask({
      title: 'تأكيد إرسال الإشعار',
      message: `${this.targetSummary(section)}. لا يمكن التراجع بعد الإرسال، هل تريد المتابعة؟`,
      variant: 'warning',
      confirmText: 'إرسال الآن',
      icon: 'fa-paper-plane',
    });
    if (!confirmed || this.submitting()) return;

    this.setBusy(true);
    this.notifications
      .send({ governmentId: section.governmentId, audience: section.audience, title, body })
      .pipe(finalize(() => this.setBusy(false)))
      .subscribe({
        next: ({ message, notification }) => {
          this.toast.success(message || 'تم إرسال الإشعار بنجاح', section.title);
          if (this.section.key === section.key) this.resetForm();
          this.sent.emit(notification);
        },
        error: (err: Error) => this.toast.error(err.message, 'فشل الإرسال'),
      });
  }

  /** "سيتم الإرسال إلى 340 عميل في سوهاج" */
  targetSummary(section: NotificationSection = this.section): string {
    const count = section.reachableUsersCount.toLocaleString('en-US');
    return `سيتم الإرسال إلى ${count} ${this.audience[section.audience].singular} في ${section.governmentName}`;
  }

  private setBusy(busy: boolean): void {
    this.submitting.set(busy);
    this.busyChange.emit(busy);
  }

  private resetForm(): void {
    this.form.reset({ title: '', body: '' });
  }
}

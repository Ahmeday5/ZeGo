import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';

import { DriverDocument, ExpiryInfo } from '../driver-details.model';

type BadgeTone = 'valid' | 'expiring' | 'expired' | 'warning' | 'danger';

interface DocumentBadge {
  tone: BadgeTone;
  icon: string;
  label: string;
}

/** كارت مستند واحد (بوجه أو أكتر) — عرض فقط. */
@Component({
  selector: 'app-document-card',
  standalone: true,
  templateUrl: './document-card.component.html',
  styleUrl: './document-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentCardComponent implements OnChanges {
  @Input({ required: true }) document!: DriverDocument;
  @Output() readonly preview = new EventEmitter<string>();

  missingCount = 0;
  badge: DocumentBadge = { tone: 'valid', icon: 'fa-circle-check', label: 'مكتملة' };

  ngOnChanges(): void {
    this.missingCount = this.document.faces.filter((f) => !f.url).length;
    this.badge = this.resolveBadge();
  }

  /** الأولوية: صور ناقصة ← حالة الانتهاء ← مكتملة. */
  private resolveBadge(): DocumentBadge {
    const total = this.document.faces.length;
    if (this.missingCount === total) return { tone: 'danger', icon: 'fa-circle-xmark', label: 'غير مرفوعة' };
    if (this.missingCount > 0) return { tone: 'warning', icon: 'fa-circle-exclamation', label: 'ناقصة' };
    if (this.document.expiry) return this.expiryBadge(this.document.expiry);
    return { tone: 'valid', icon: 'fa-circle-check', label: 'مكتملة' };
  }

  private expiryBadge(expiry: ExpiryInfo): DocumentBadge {
    const days = Math.abs(expiry.daysLeft);
    switch (expiry.state) {
      case 'expired':
        return { tone: 'expired', icon: 'fa-circle-xmark', label: days === 0 ? 'منتهية' : `منتهية منذ ${days} يوم` };
      case 'expiring':
        return {
          tone: 'expiring',
          icon: 'fa-clock',
          label: expiry.daysLeft === 0 ? 'تنتهي اليوم' : `تنتهي خلال ${days} يوم`,
        };
      default:
        return { tone: 'valid', icon: 'fa-circle-check', label: 'سارية' };
    }
  }
}

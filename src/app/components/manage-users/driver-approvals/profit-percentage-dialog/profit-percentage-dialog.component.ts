import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

export const PROFIT_PERCENTAGE_MIN = 0;
export const PROFIT_PERCENTAGE_MAX = 100;

/** نافذة تعديل نسبة ربح الكابتن — عرض وتحقق فقط، والحفظ مسؤولية الأب. */
@Component({
  selector: 'app-profit-percentage-dialog',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './profit-percentage-dialog.component.html',
  styleUrl: './profit-percentage-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfitPercentageDialogComponent implements OnChanges {
  @Input() open = false;
  @Input() currentValue: number | null = null;
  @Input() saving = false;

  @Output() readonly closed = new EventEmitter<void>();
  @Output() readonly submitted = new EventEmitter<number>();

  @ViewChild('input') private input?: ElementRef<HTMLInputElement>;

  readonly min = PROFIT_PERCENTAGE_MIN;
  readonly max = PROFIT_PERCENTAGE_MAX;

  readonly control = new FormControl<number | null>(null, [
    Validators.required,
    Validators.min(PROFIT_PERCENTAGE_MIN),
    Validators.max(PROFIT_PERCENTAGE_MAX),
  ]);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open']?.currentValue) {
      this.control.reset(this.currentValue);
      setTimeout(() => this.input?.nativeElement.select());
    }
  }

  get unchanged(): boolean {
    return this.control.value === this.currentValue;
  }

  submit(event?: Event): void {
    // لا يوجد NgForm/FormGroupDirective هنا، فنمنع الـ submit الأصلي يدويًا حتى لا تُعاد تحميل الصفحة.
    event?.preventDefault();
    this.control.markAsTouched();
    if (this.saving || this.control.invalid || this.unchanged) return;
    this.submitted.emit(Number(this.control.value));
  }

  cancel(): void {
    if (!this.saving) this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) this.cancel();
  }
}

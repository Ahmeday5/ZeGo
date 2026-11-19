import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';

export interface LightboxImage {
  url: string;
  title: string;
}

const ZOOM_SCALE = 2;

/**
 * معاينة صور بملء الشاشة مع تنقل بين الصور، تكبير، تدوير، وصور مصغّرة.
 * مُتحكَّم فيه بالكامل من الأب: `index = null` يعني مقفول.
 *
 * <app-image-lightbox [images]="gallery" [index]="i" (indexChange)="i = $event" />
 */
@Component({
  selector: 'app-image-lightbox',
  standalone: true,
  templateUrl: './image-lightbox.component.html',
  styleUrl: './image-lightbox.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageLightboxComponent implements OnChanges, OnDestroy {
  private readonly document = inject(DOCUMENT);

  @Input({ required: true }) images: LightboxImage[] = [];
  @Input() index: number | null = null;
  @Output() readonly indexChange = new EventEmitter<number | null>();

  @ViewChild('closeButton') private closeButton?: ElementRef<HTMLButtonElement>;

  readonly zoomed = signal(false);
  readonly rotation = signal(0);
  readonly status = signal<'loading' | 'loaded' | 'error'>('loading');
  /** نقطة التكبير تتبع المؤشر، فيقدر الأدمن يتفحّص أي جزء من المستند. */
  readonly origin = signal('50% 50%');

  private previouslyFocused: HTMLElement | null = null;

  get isOpen(): boolean {
    return this.index !== null && !!this.images[this.index];
  }

  get current(): LightboxImage | null {
    return this.index !== null ? (this.images[this.index] ?? null) : null;
  }

  get hasMany(): boolean {
    return this.images.length > 1;
  }

  get transform(): string {
    return `rotate(${this.rotation()}deg) scale(${this.zoomed() ? ZOOM_SCALE : 1})`;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['index']) return;
    const wasOpen = changes['index'].previousValue !== null && changes['index'].previousValue !== undefined;

    this.resetView();
    if (this.isOpen && !wasOpen) this.onOpen();
    if (!this.isOpen && wasOpen) this.onClose();
  }

  ngOnDestroy(): void {
    this.unlockScroll();
  }

  close(): void {
    this.indexChange.emit(null);
  }

  next(): void {
    if (!this.hasMany || this.index === null) return;
    this.indexChange.emit((this.index + 1) % this.images.length);
  }

  prev(): void {
    if (!this.hasMany || this.index === null) return;
    this.indexChange.emit((this.index - 1 + this.images.length) % this.images.length);
  }

  goTo(i: number): void {
    if (i !== this.index) this.indexChange.emit(i);
  }

  toggleZoom(): void {
    this.zoomed.update((z) => !z);
  }

  rotate(): void {
    this.rotation.update((r) => (r + 90) % 360);
  }

  onPan(event: MouseEvent): void {
    if (!this.zoomed()) return;
    const el = event.currentTarget as HTMLElement;
    const x = (event.offsetX / el.offsetWidth) * 100;
    const y = (event.offsetY / el.offsetHeight) * 100;
    this.origin.set(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (!this.isOpen) return;
    // الواجهة RTL: السهم الأيسر = التالي، والأيمن = السابق.
    const actions: Record<string, () => void> = {
      Escape: () => this.close(),
      ArrowLeft: () => this.next(),
      ArrowRight: () => this.prev(),
      '+': () => this.zoomed.set(true),
      '-': () => this.zoomed.set(false),
      r: () => this.rotate(),
    };
    const action = actions[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  }

  private resetView(): void {
    this.zoomed.set(false);
    this.rotation.set(0);
    this.origin.set('50% 50%');
    this.status.set('loading');
  }

  private onOpen(): void {
    this.previouslyFocused = this.document.activeElement as HTMLElement | null;
    this.document.body.style.overflow = 'hidden';
    // ننتظر render الـ overlay قبل نقل الـ focus عليه.
    setTimeout(() => this.closeButton?.nativeElement.focus());
  }

  private onClose(): void {
    this.unlockScroll();
    this.previouslyFocused?.focus?.();
    this.previouslyFocused = null;
  }

  private unlockScroll(): void {
    this.document.body.style.overflow = '';
  }
}

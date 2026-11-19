import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { NotificationComponent } from './notification.component';
import { NotificationSection } from '../../types/notification.type';

const SECTIONS: NotificationSection[] = [
  {
    key: 'sohag-clients',
    title: 'سوهاج – رسائل العملاء',
    governmentId: 20,
    governmentName: 'سوهاج',
    audience: 'Client',
    reachableUsersCount: 340,
    sentNotificationsCount: 12,
    lastSentAt: '2026-11-19T10:35:02Z',
  },
  {
    key: 'alexandria-drivers',
    title: 'الإسكندرية – رسائل الكباتن',
    governmentId: 2,
    governmentName: 'الإسكندرية',
    audience: 'Driver',
    reachableUsersCount: 0,
    sentNotificationsCount: 0,
    lastSentAt: null,
  },
];

describe('NotificationComponent', () => {
  let fixture: ComponentFixture<NotificationComponent>;
  let component: NotificationComponent;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotificationComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function flushSections(): void {
    http
      .expectOne((r) => r.url.endsWith('/api/Dashboard/notifications/sections'))
      .flush({ statusCode: 200, message: 'ok', data: SECTIONS });
    fixture.detectChanges();
  }

  function flushHistory(governmentId: number, audience: string): void {
    const req = http.expectOne((r) => r.url.endsWith('/api/Dashboard/notifications'));
    expect(req.request.params.get('governmentId')).toBe(String(governmentId));
    expect(req.request.params.get('audience')).toBe(audience);
    req.flush({ statusCode: 200, message: 'ok', data: { pageIndex: 1, pageSize: 20, count: 0, data: [] } });
    fixture.detectChanges();
  }

  it('opens the first section and loads only its history', () => {
    flushSections();
    expect(component.activeSection()?.key).toBe('sohag-clients');
    flushHistory(20, 'Client');

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('سيتم الإرسال إلى 340 عميل في سوهاج');
  });

  it('warns and disables sending when a section has no reachable devices', () => {
    flushSections();
    flushHistory(20, 'Client');

    component.selectSection('alexandria-drivers');
    fixture.detectChanges();
    flushHistory(2, 'Driver');

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('لا يوجد مستخدمون بأجهزة مسجلة في هذا القسم');
    expect(el.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBeTrue();
  });

  it('shows the backend error message when sections fail to load', () => {
    http
      .expectOne((r) => r.url.endsWith('/sections'))
      .flush({ statusCode: 500, message: 'خطأ من الخادم' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('خطأ من الخادم');
  });
});

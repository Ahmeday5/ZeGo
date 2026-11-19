import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(NotificationsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts the section scope and content to notifications/send', () => {
    let message = '';
    service
      .send({ governmentId: 20, audience: 'Client', title: 'عنوان', body: 'نص' })
      .subscribe((res) => (message = res.message));

    const req = http.expectOne((r) => r.url.endsWith('/api/Dashboard/notifications/send'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ governmentId: 20, audience: 'Client', title: 'عنوان', body: 'نص' });
    req.flush({ statusCode: 200, message: 'تم إرسال الإشعار إلى 330 من أصل 340 جهاز', data: { id: 1 } });

    expect(message).toBe('تم إرسال الإشعار إلى 330 من أصل 340 جهاز');
  });

  it('surfaces the backend message verbatim on 4xx errors (including 404)', () => {
    let error = '';
    service
      .send({ governmentId: 999, audience: 'Client', title: 't', body: 'b' })
      .subscribe({ error: (e: Error) => (error = e.message) });

    http
      .expectOne((r) => r.url.endsWith('/send'))
      .flush({ statusCode: 404, message: 'المحافظة غير موجودة' }, { status: 404, statusText: 'Not Found' });

    expect(error).toBe('المحافظة غير موجودة');
  });

  it('filters history by section and clamps pageSize to the backend maximum', () => {
    service.getHistory({ governmentId: 20, audience: 'Driver', pageIndex: 2, pageSize: 500 }).subscribe();

    const req = http.expectOne((r) => r.url.endsWith('/api/Dashboard/notifications'));
    expect(req.request.params.get('governmentId')).toBe('20');
    expect(req.request.params.get('audience')).toBe('Driver');
    expect(req.request.params.get('pageIndex')).toBe('2');
    expect(req.request.params.get('pageSize')).toBe('100');
    req.flush({ statusCode: 200, message: 'ok', data: { pageIndex: 2, pageSize: 100, count: 0, data: [] } });
  });
});

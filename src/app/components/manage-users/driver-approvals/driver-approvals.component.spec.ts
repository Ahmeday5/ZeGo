import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { DriverApprovalsComponent } from './driver-approvals.component';
import { DRIVER_100 } from './driver.fixture.spec-helper';

describe('DriverApprovalsComponent', () => {
  let fixture: ComponentFixture<DriverApprovalsComponent>;
  let component: DriverApprovalsComponent;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DriverApprovalsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '100' })) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DriverApprovalsComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('shows a skeleton, then renders the driver', () => {
    expect(component.loadState()).toBe('loading');
    expect(fixture.nativeElement.querySelector('.skeleton')).toBeTruthy();

    http.expectOne((r) => r.url.endsWith('/api/Dashboard/driver/100')).flush({ statusCode: 200, message: 'ok', data: DRIVER_100 });
    fixture.detectChanges();

    expect(component.loadState()).toBe('ready');
    expect(text()).toContain('Abd Alaziz Omar');
    expect(text()).toContain('لا توجد تقييمات بعد');
    expect(text()).toContain('#DC143C');
    // 3 مستندات، 2 وش ناقص (ضهر البطاقة + رخصة القيادة) يظهروا كـ "غير مرفوع" مش صورة مكسورة.
    expect(fixture.nativeElement.querySelectorAll('app-document-card').length).toBe(3);
    expect(fixture.nativeElement.querySelectorAll('.face__frame--empty').length).toBe(2);
  });

  it('opens the lightbox at the clicked image', () => {
    http.expectOne((r) => r.url.endsWith('/driver/100')).flush({ statusCode: 200, message: 'ok', data: DRIVER_100 });
    fixture.detectChanges();

    component.openImage(DRIVER_100.carLicenseUrl!);
    fixture.detectChanges();

    const index = component.lightboxIndex()!;
    expect(component.gallery()[index].title).toBe('رخصة المركبة — الوجه الخلفي');
    expect(document.querySelector('.lightbox')).toBeTruthy();

    component.lightboxIndex.set(null);
    fixture.detectChanges();
  });

  it('shows an error state with the backend message', () => {
    http
      .expectOne((r) => r.url.endsWith('/driver/100'))
      .flush({ message: 'not found' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(component.loadState()).toBe('error');
    expect(text()).toContain('هذا الكابتن غير موجود أو تم حذفه.');
  });
});

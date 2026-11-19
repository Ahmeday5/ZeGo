import { NotificationAudience } from '../../types/notification.type';

export interface AudiencePresentation {
  /** صيغة العدّ: "340 عميل". */
  singular: string;
  /** صيغة الجمع: "رسائل العملاء". */
  plural: string;
  /** أيقونة Font Awesome. */
  icon: string;
}

/** طريقة عرض كل جمهور في الواجهة — مكان واحد لتعديل النصوص والأيقونات. */
export const AUDIENCE_PRESENTATION: Readonly<Record<NotificationAudience, AudiencePresentation>> = {
  Client: { singular: 'عميل', plural: 'العملاء', icon: 'fa-solid fa-users' },
  Driver: { singular: 'كابتن', plural: 'الكباتن', icon: 'fa-solid fa-car-side' },
};

export const NOTIFICATION_LIMITS = {
  titleMaxLength: 100,
  bodyMaxLength: 1000,
  /** أقصى pageSize يقبله الـ backend. */
  maxPageSize: 100,
  defaultPageSize: 20,
  pageSizeOptions: [10, 20, 50, 100] as number[],
} as const;

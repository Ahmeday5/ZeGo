/**
 * عقود (contracts) إشعارات الأقسام — مطابقة لـ:
 *   GET  /api/Dashboard/notifications/sections
 *   POST /api/Dashboard/notifications/send
 *   GET  /api/Dashboard/notifications
 */

/** الجمهور المستهدف كما يرسله/يستقبله الـ backend. */
export type NotificationAudience = 'Client' | 'Driver';

/** مفاتيح الأقسام المعروفة حاليًا. نترك النوع مفتوحًا (string) لتقبّل أي قسم جديد يضيفه الـ backend بدون كسر الواجهة. */
export type NotificationSectionKey =
  | 'sohag-clients'
  | 'sohag-drivers'
  | 'alexandria-clients'
  | 'alexandria-drivers'
  | (string & {});

export interface NotificationSection {
  key: NotificationSectionKey;
  title: string;
  /** لا يُكتب ثابتًا في الكود أبدًا — يُؤخذ دائمًا من response الأقسام. */
  governmentId: number;
  governmentName: string;
  audience: NotificationAudience;
  /** عدد الأجهزة المسجلة التي سيصلها الإشعار. */
  reachableUsersCount: number;
  sentNotificationsCount: number;
  /** ISO-8601 بتوقيت UTC، أو null لو لم يُرسل أي إشعار بعد. */
  lastSentAt: string | null;
}

export interface SendNotificationRequest {
  governmentId: number;
  audience: NotificationAudience;
  title: string;
  body: string;
}

export interface SentNotification {
  id: number;
  title: string;
  body: string;
  audience: NotificationAudience;
  governmentId: number;
  governmentName: string;
  targetedCount: number;
  successCount: number;
  failureCount: number;
  sentBy: string;
  /** ISO-8601 بتوقيت UTC. */
  createdAt: string;
}

/** نتيجة الإرسال: رسالة الـ backend (تُعرض للمستخدم كما هي) + الإشعار المُنشأ. */
export interface SendNotificationResult {
  message: string;
  notification: SentNotification;
}

export interface NotificationHistoryQuery {
  governmentId: number;
  audience: NotificationAudience;
  pageIndex: number;
  pageSize: number;
}

export interface PagedResult<T> {
  pageIndex: number;
  pageSize: number;
  /** إجمالي العناصر — يُحسب منه عدد الصفحات. */
  count: number;
  data: T[];
}

import { scopesFor } from './accessV5.ts';
import { questionOrgans } from '../src/lib/questionBank.ts';

export const QUESTION_SERVICE_PREFIX = 'question-subscription:';
export const paidStatuses = ['تأیید و پرداخت شد', 'تکمیل شده'];

export const SUBSCRIPTION_ORDER_STATUSES = [
  'در انتظار تأیید رسید',
  'در حال بررسی',
  'تأیید و پرداخت شد',
  'تکمیل شده',
  'نیازمند اصلاح یا رد شده',
  'لغو شده',
] as const;

export type SubscriptionOrderStatus = (typeof SUBSCRIPTION_ORDER_STATUSES)[number];
export type SubscriptionLifecycleState = 'active' | 'pending' | 'expired' | 'rejected' | 'cancelled';

/**
 * Finite state machine transition table for question bank subscription orders.
 * - Pending / Reviewing orders can move to reviewing, approved (paid), rejected, or cancelled.
 * - Rejected orders can be re-reviewed, approved (override/recheck), or cancelled.
 * - Paid/Active orders can move to completed or cancelled (revokes access immediately).
 * - Cancelled is a terminal state to prevent accidental resurrection of revoked orders.
 */
export const SUBSCRIPTION_STATUS_TRANSITIONS: Record<SubscriptionOrderStatus, readonly SubscriptionOrderStatus[]> = {
  'در انتظار تأیید رسید': ['در حال بررسی', 'تأیید و پرداخت شد', 'نیازمند اصلاح یا رد شده', 'لغو شده'],
  'در حال بررسی': ['تأیید و پرداخت شد', 'نیازمند اصلاح یا رد شده', 'لغو شده'],
  'نیازمند اصلاح یا رد شده': ['در حال بررسی', 'تأیید و پرداخت شد', 'لغو شده'],
  'تأیید و پرداخت شد': ['تکمیل شده', 'لغو شده'],
  'تکمیل شده': ['لغو شده'],
  'لغو شده': [],
};

export function canTransitionSubscriptionStatus(fromStatus: string, toStatus: string): boolean {
  if (!SUBSCRIPTION_ORDER_STATUSES.includes(toStatus as SubscriptionOrderStatus)) return false;
  if (fromStatus === toStatus) return true;
  const allowed = SUBSCRIPTION_STATUS_TRANSITIONS[fromStatus as SubscriptionOrderStatus];
  if (!allowed) return true; // Legacy unknown status may migrate into any valid FSM state
  return allowed.includes(toStatus as SubscriptionOrderStatus);
}

export function getSubscriptionLifecycleState(order: any, now = Date.now()): SubscriptionLifecycleState {
  if (!order) return 'pending';
  if (order.status === 'لغو شده') return 'cancelled';
  if (order.status === 'نیازمند اصلاح یا رد شده') return 'rejected';
  if (paidStatuses.includes(order.status)) {
    const expiresMs = Date.parse(order.subscriptionExpiresAt || '');
    if (Number.isFinite(expiresMs) && expiresMs <= now) return 'expired';
    return 'active';
  }
  return 'pending';
}

export function subscriptionPlans(db: any) {
  return questionOrgans
    .map((o) => ({
      system: o.id,
      title: `اشتراک سؤال‌های ${o.label}`,
      priceToman: 100000,
      durationDays: 365,
      enabled: true,
      scope: { system: o.id },
      ...db.questionSubscriptionPlans?.[o.id],
    }))
    .concat(db.questionCustomPlans || []);
}

export function questionAccess(db: any, user: any, now = Date.now()) {
  const staff = !!user && ['superadmin', 'admin'].includes(user.role);
  const subscriptions = (db.orders || []).filter(
    (o: any) =>
      user &&
      o.userId === user.id &&
      o.serviceType === 'question_subscription' &&
      paidStatuses.includes(o.status) &&
      o.subscriptionStartsAt &&
      Date.parse(o.subscriptionStartsAt) <= now &&
      Date.parse(o.subscriptionExpiresAt) > now &&
      (o.subscriptionScope || questionOrgans.some((s) => s.id === o.subscriptionSystem))
  );
  const expires: Record<string, string> = {};
  for (const o of subscriptions) {
    if (!expires[o.subscriptionSystem] || o.subscriptionExpiresAt > expires[o.subscriptionSystem]) {
      expires[o.subscriptionSystem] = o.subscriptionExpiresAt;
    }
  }
  return {
    staff,
    scopes: scopesFor(db, user, now),
    systems: Object.keys(expires),
    expires,
    previewLimit: 10,
  };
}

export function activateQuestionSubscription(db: any, order: any, now = Date.now()) {
  if (order.serviceType !== 'question_subscription' || !paidStatuses.includes(order.status) || order.subscriptionStartsAt) {
    return;
  }
  if (
    (!order.subscriptionScope && !questionOrgans.some((s) => s.id === order.subscriptionSystem)) ||
    !Number.isInteger(order.subscriptionDurationDays) ||
    order.subscriptionDurationDays < 1 ||
    order.subscriptionDurationDays > 3660 ||
    order.amount <= 0
  ) {
    throw Error('اطلاعات اشتراک معتبر نیست.');
  }
  const previous = (db.orders || [])
    .filter(
      (o: any) =>
        o.id !== order.id &&
        o.userId === order.userId &&
        o.subscriptionSystem === order.subscriptionSystem &&
        JSON.stringify(o.subscriptionScope || {}) === JSON.stringify(order.subscriptionScope || {}) &&
        o.serviceType === 'question_subscription' &&
        paidStatuses.includes(o.status)
    )
    .map((o: any) => Date.parse(o.subscriptionExpiresAt) || 0);
  const start = Math.max(now, ...previous);
  order.subscriptionStartsAt = new Date(start).toISOString();
  order.subscriptionExpiresAt = new Date(start + order.subscriptionDurationDays * 86400000).toISOString();
}

export function collectionScopes(db: any, user: any, id: string) {
  const now = Date.now();
  const owned = (db.orders || []).filter(
    (o: any) =>
      user &&
      o.userId === user.id &&
      o.subscriptionSystem === id &&
      o.serviceType === 'question_subscription' &&
      paidStatuses.includes(o.status) &&
      Date.parse(o.subscriptionStartsAt) <= now &&
      Date.parse(o.subscriptionExpiresAt) > now
  );
  return owned.length
    ? owned.map((o: any) => o.subscriptionScope || { system: o.subscriptionSystem })
    : subscriptionPlans(db)
        .filter((p: any) => p.system === id)
        .map((p: any) => p.scope || { system: p.system });
}

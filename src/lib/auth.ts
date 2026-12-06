import { apiFetch } from '@/lib/api'
import { parseApiResponse, toUserFriendlyError } from '@/lib/errorMessages'
export type UserRole = 'student' | 'admin' | 'superadmin';

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isStaff?: boolean;
  adminPermissions?: string[];
  disabled?: boolean;
  interests: string[];
  createdAt: string;
  progress: Record<string, number>;
  persianFirstName?: string;
  persianLastName?: string;
  englishFirstName?: string;
  englishLastName?: string;
  educationLevel?: string;
  educationOther?: string;
  semester?: string;
  major?: string;
  avatarUrl?: string;
  username?: string;
  title?: string;
  bio?: string;
  mustChangePassword?: boolean;
};

type StoredUser = User & { passwordHash: string };

const USERS_KEY = 'bionova_users_v1';
const SESSION_KEY = 'bionova_session_v1';
const LEADS_KEY = 'bionova_leads_v1';
const ORDERS_KEY = 'bionova_orders_v1';
const TOKEN_KEY = 'bionova_auth_token_v1';

const read = <T>(key: string, fallback: T): T => {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota issues
  }
};

export const hashPassword = async (password: string) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
};

export const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
export const validatePassword = (password: string) =>
  password.length >= 8 &&
  password.length <= 128 &&
  /[A-Z]/.test(password) &&
  /[0-9]/.test(password) &&
  /[!-/:-@\[-`{-~]/.test(password);

export const normalizePhone = (phone: string) => {
  const compact = phone.trim().replace(/[\s().-]/g, '');
  const digits = compact.replace(/^\+98|^0098|^98/, '').replace(/^0/, '');
  return /^9\d{9}$/.test(digits) ? `+98${digits}` : null;
};

export async function registerUser(
  input: Omit<User, 'id' | 'createdAt' | 'progress'> & { password: string }
): Promise<User> {
  const email = input.email.trim().toLowerCase();
  const phone = normalizePhone(input.phone);
  if (!validateEmail(email)) throw new Error('ایمیل معتبر نیست.');
  if (!phone) throw new Error('شماره موبایل ایران معتبر نیست.');
  if (!validatePassword(input.password))
    throw new Error('رمز عبور باید حداقل ۸ کاراکتر شامل یک حرف بزرگ انگلیسی (A–Z)، یک عدد (0–9) و یک نشانه خاص مانند !@#$% باشد.');

  try {
    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });
    const data = await parseApiResponse(res, 'ثبت‌نام انجام نشد. لطفاً دوباره تلاش کنید.');
    if (data.requiresLogin) throw new Error('حساب ساخته شد؛ برای ورود با تأیید ایمیل به صفحه ورود بروید.');
    saveAuthSession(data.user, data.token);
    return data.user;
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'ثبت‌نام انجام نشد. لطفاً دوباره تلاش کنید.'));
  }
}

export function saveAuthSession(user: User, token?: string) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  write(SESSION_KEY, user);
}

export async function loginUser(emailInput: string, password: string, challenge: any = {}): Promise<User> {
  try {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailInput.trim().toLowerCase(), password, ...challenge })
    });
    const data = await parseApiResponse(res, 'ایمیل یا رمز عبور نامعتبر است.');
    saveAuthSession(data.user, data.token);
    return data.user;
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'ورود انجام نشد. لطفاً دوباره تلاش کنید.'));
  }
}

export const getSession = (): User | null => read<User | null>(SESSION_KEY, null);

export const logoutUser = () => {
  void apiFetch('/api/auth/logout', { method: 'POST' });
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(TOKEN_KEY);
};

export async function elevateWithCode(email: string, code: string): Promise<User> {
  try {
    const response = await apiFetch('/api/auth/elevate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code })
    });
    const data = await parseApiResponse(response, 'ارتقا انجام نشد.');
    write(SESSION_KEY, data.user);
    return data.user;
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'ارتقا انجام نشد.'));
  }
}
export const promoteLocalAdmin = (_userId: string): User => { throw new Error('تخصیص نقش فقط از پنل مدیر ارشد مجاز است.') }

export const updateProgress = (userId: string, courseId: string, progress: number) => {
  const users = read<StoredUser[]>(USERS_KEY, []);
  const index = users.findIndex((user) => user.id === userId);
  if (index >= 0) {
    users[index].progress[courseId] = Math.max(0, Math.min(100, progress));
    write(USERS_KEY, users);
  }
  const session = getSession();
  if (session?.id === userId) {
    session.progress[courseId] = Math.max(0, Math.min(100, progress));
    write(SESSION_KEY, session);
  }
};

export type Lead = {
  name: string;
  email: string;
  phone: string;
  goal: string;
  source: string;
  createdAt: string;
};

export const saveLead = async (lead: Lead) => {
  try {
    const response = await apiFetch('/api/bot/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lead)
    });
    await parseApiResponse(response, 'ثبت درخواست انجام نشد.');
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'ثبت درخواست انجام نشد.'));
  }
};

export type OrderReceipt = {
  trackingCode: string;
  payerCardEnd: string;
  payerName?: string;
  receiptImageUrl?: string;
  submittedAt: string;
};

export type CustomerOrder = {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  serviceId?: string;
  serviceTitle: string;
  price?: string;
  amount?: number;
  discountCode?: string | null;
  note: string;
  receipt?: OrderReceipt;
  rejectionReason?: string;
  status:
    | 'درخواست ثبت شد'
    | 'در حال بررسی'
    | 'در انتظار تأیید رسید'
    | 'تأیید و پرداخت شد'
    | 'نیازمند اصلاح یا رد شده'
    | 'تکمیل شده'
    | 'لغو شده';
  createdAt: string;
};

export const createOrder = async (order: Omit<CustomerOrder, 'id' | 'createdAt' | 'status'>): Promise<CustomerOrder> => {
  const next: CustomerOrder = {
    ...order,
    id: `ord-${Date.now().toString().slice(-6)}`,
    status: 'درخواست ثبت شد',
    createdAt: new Date().toISOString()
  };

  try {
    const res = await apiFetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) });
    const data = await parseApiResponse(res, 'سفارش ذخیره نشد.');
    return data.order;
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'سفارش ذخیره نشد.'));
  }
};

export const submitCardTransferReceipt = async (data: {
  userId?: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  courseId: string;
  courseTitle: string;
  amount: number;
  discountApplied?: string;
  trackingCode: string;
  payerCardEnd: string;
  payerName: string;
  receiptImageUrl?: string;
  notes?: string;
}): Promise<CustomerOrder> => {
  try {
    const res = await apiFetch('/api/orders/card-transfer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await parseApiResponse(res, 'خطا در ثبت رسید پرداخت');
    return result.order;
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'خطا در ثبت رسید پرداخت'));
  }
};

export const verifyOrderReceipt = async (
  orderId: string,
  decision: 'approved' | 'rejected',
  rejectionReason?: string
): Promise<CustomerOrder> => {
  try {
    const res = await apiFetch(`/api/orders/${orderId}/verify-receipt`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, rejectionReason })
    });
    const result = await parseApiResponse(res, 'خطا در بررسی رسید');
    return result.order;
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'خطا در بررسی رسید'));
  }
};

export const getOrders = (userId?: string): CustomerOrder[] => {
  return read<CustomerOrder[]>(ORDERS_KEY, []).filter((item) => !userId || item.userId === userId);
};

export async function fetchServerOrders(userId?: string): Promise<CustomerOrder[]> {
  try {
    const url = userId ? `/api/orders?userId=${encodeURIComponent(userId)}` : '/api/orders';
    const res = await apiFetch(url);
    if (res.ok) {
      const data = await res.json();
      write(ORDERS_KEY, data);
      return data;
    }
  } catch {
    // fallback to local
  }
  return getOrders(userId);
}

export type SiteNotification = {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order_status' | 'event_broadcast' | 'system';
  link?: string;
  read: boolean;
  createdAt: string;
};

export async function fetchNotifications(userId?: string): Promise<SiteNotification[]> {
  try {
    const url = userId ? `/api/notifications?userId=${encodeURIComponent(userId)}` : '/api/notifications';
    const res = await apiFetch(url);
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // silent
  }
  return [];
}

export async function markNotificationAsRead(id: string): Promise<void> {
  try {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
  } catch {
    // silent
  }
}

export async function markAllNotificationsAsRead(userId?: string): Promise<void> {
  try {
    await apiFetch('/api/notifications/read-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    });
  } catch {
    // silent
  }
}

export async function broadcastEventNotification(data: {
  title: string;
  message: string;
  link?: string;
  channels: { inApp: boolean; telegram: boolean; sms: boolean; email: boolean };
}): Promise<{ success: boolean; message: string; dispatchedChannels: string[] }> {
  try {
    const res = await apiFetch('/api/admin/events/broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return await parseApiResponse(res, 'خطا در ارسال اطلاع‌رسانی');
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'خطا در ارسال اطلاع‌رسانی'));
  }
}

export async function fetchCompanyBankDetails() {
  try {
    const res = await apiFetch('/api/company/bank-details');
    return await parseApiResponse(res, 'دریافت حساب بانکی انجام نشد.');
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'دریافت حساب بانکی انجام نشد.'));
  }
}

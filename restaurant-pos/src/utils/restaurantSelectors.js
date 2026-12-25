export const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';

export const formatVnd = value => `${new Intl.NumberFormat('vi-VN').format(Math.round(Number(value) || 0))}đ`;

export const roundVnd = (amount, unit = 1000) => {
  const increment = Math.max(1, Number(unit) || 1);
  return Math.round((Number(amount) || 0) / increment) * increment;
};

export const getVietnamDateKey = value => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = type => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

export const formatVietnamTime = value => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

export const formatVietnamDateTime = value => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIME_ZONE,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
};

export const formatVietnamLongDate = value => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIME_ZONE,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
};

export const getVietnamHour = value => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TIME_ZONE,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(date));
};

export const getVietnamPeriodBounds = (period, now = new Date()) => {
  const vietnamOffset = 7 * 60 * 60 * 1000;
  const vietnamNow = new Date(now.getTime() + vietnamOffset);
  const year = vietnamNow.getUTCFullYear();
  const month = vietnamNow.getUTCMonth();
  const day = vietnamNow.getUTCDate();
  let startTime = Date.UTC(year, month, day) - vietnamOffset;

  if (period === 'week') {
    const daysSinceMonday = (vietnamNow.getUTCDay() + 6) % 7;
    startTime -= daysSinceMonday * 24 * 60 * 60 * 1000;
  } else if (period === 'month') {
    startTime = Date.UTC(year, month, 1) - vietnamOffset;
  }

  const start = new Date(startTime);
  const previousStart = new Date(startTime);
  if (period === 'day') previousStart.setUTCDate(previousStart.getUTCDate() - 1);
  else if (period === 'week') previousStart.setUTCDate(previousStart.getUTCDate() - 7);
  else if (period === 'month') previousStart.setUTCMonth(previousStart.getUTCMonth() - 1);

  return { start, end: now, previousStart, previousEnd: start };
};

export const createSequentialId = (kind, records = [], date = new Date()) => {
  const prefixes = { invoice: 'HD', order: 'DH', booking: 'VN' };
  const prefix = prefixes[kind];
  if (!prefix) throw new Error(`Unknown sequential ID type: ${kind}`);
  const year = Number(new Intl.DateTimeFormat('en', {
    timeZone: VN_TIME_ZONE,
    year: 'numeric',
  }).format(date));
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  const next = records.reduce((max, record) => {
    const match = String(record.id || record.code || '').match(pattern);
    return Math.max(max, match ? Number(match[1]) : 0);
  }, 0) + 1;
  return `${prefix}-${year}-${String(next).padStart(4, '0')}`;
};

export const selectPaidInvoices = (invoices = []) => (
  invoices.filter(invoice => invoice.status === 'paid')
);

export const selectRevenueByPaymentMethod = (invoices = [], payments = []) => {
  const paidInvoices = selectPaidInvoices(invoices);
  const methods = paidInvoices.reduce((result, invoice) => {
    const invoicePayments = payments.filter(payment => (
      payment.invoiceId === invoice.id && payment.status === 'paid'
    ));
    if (invoicePayments.length) {
      invoicePayments.forEach(payment => {
        result[payment.method] = (result[payment.method] || 0) + Number(payment.amount || 0);
      });
    } else {
      const method = invoice.paymentMethod || 'cash';
      result[method] = (result[method] || 0) + Number(invoice.total || 0);
    }
    return result;
  }, {});
  return {
    total: paidInvoices.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0),
    invoiceCount: paidInvoices.length,
    cash: methods.cash || 0,
    transfer: methods.transfer || 0,
    card: methods.card || 0,
  };
};

export const selectInvoicesInRange = (invoices = [], start, end) => {
  const startTime = new Date(start).getTime();
  const endTime = new Date(end).getTime();
  return selectPaidInvoices(invoices).filter(invoice => {
    const createdAt = new Date(invoice.createdAt).getTime();
    return createdAt >= startTime && createdAt < endTime;
  });
};

import React, { useEffect, useMemo, useState } from 'react';
import { Clock, AlertCircle, CheckCircle, XCircle, ChefHat, Bell, Utensils } from 'lucide-react';
import { formatPrice } from '../data/mockData';
import { getEstimatedPrepMinutes } from '../utils/restaurantSelectors';
import { t } from '../data/i18n';
import Modal from './ui/Modal';

const STATUS_META = {
  awaiting_approval: { label: 'Chờ xác nhận', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  pending: { label: 'Đã nhận', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  cooking: { label: 'Đang chế biến', cls: 'bg-orange-100 text-orange-800 border-orange-200' },
  ready: { label: 'Sẵn sàng', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  served: { label: 'Đã lên bàn', cls: 'bg-teal-100 text-teal-800 border-teal-200' },
  cancelled: { label: 'Đã hủy', cls: 'bg-red-100 text-red-700 border-red-200' },
};

const formatCountdown = (seconds) => {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

const OrderTrackingModal = ({
  isOpen,
  onClose,
  orders = [],
  tableNumber,
  menuItems = [],
  kitchenHistory = [],
  cancelMinutes = 2,
  onSelfCancelItem,
  onRequestCancelWithStaff,
  lang = 'vi',
  darkMode = false,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isOpen) return undefined;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  const groupedRounds = useMemo(() => {
    const map = new Map();
    (orders || []).forEach(item => {
      const round = Number(item.round || 1);
      if (!map.has(round)) map.set(round, []);
      map.get(round).push(item);
    });
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [orders]);

  const activeTotal = useMemo(() => (
    (orders || []).reduce((sum, item) => {
      if (item.status === 'cancelled') return sum;
      const toppingCost = (item.toppings || []).reduce((s, tp) => s + Number(tp.price || 0), 0);
      return sum + (Number(item.price || 0) + toppingCost) * Number(item.quantity || 1);
    }, 0)
  ), [orders]);

  const maxWaitMinutes = useMemo(() => {
    const waitingItems = (orders || []).filter(item => ['awaiting_approval', 'pending', 'cooking'].includes(item.status));
    if (waitingItems.length === 0) return 0;
    return Math.max(...waitingItems.map(item => getEstimatedPrepMinutes(item.itemId, menuItems, kitchenHistory)));
  }, [orders, menuItems, kitchenHistory]);

  const cancelWindowMs = Math.max(1, Number(cancelMinutes) || 2) * 60000;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${t(lang, 'trackingTitle')} · Bàn ${String(tableNumber).padStart(2, '0')}`}
      description="Cập nhật trực tiếp theo từng đợt gọi từ bếp."
      width="560px"
      className={darkMode ? 'customer-modal-dark' : ''}
      footer={(
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="block text-[11px] font-bold text-[var(--text-muted)]">Tổng tạm tính</span>
            <span className="text-base font-black text-orange-600">{formatPrice(activeTotal)}</span>
          </div>
          <button type="button" onClick={onClose} className="ui-button ui-button--secondary">
            Đóng
          </button>
        </div>
      )}
    >
      {maxWaitMinutes > 0 && (
        <div className="mb-4 flex items-center justify-between rounded-2xl border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs font-bold text-orange-900">
          <span className="flex items-center gap-2">
            <ChefHat className="h-4 w-4 text-orange-600" />
            <span>{t(lang, 'estimatedWait')}</span>
          </span>
          <span className="rounded-full bg-white px-2.5 py-0.5 font-black text-orange-700">
            ~{maxWaitMinutes} {t(lang, 'minutesShort')}
          </span>
        </div>
      )}

      {!orders?.length ? (
        <div className="py-10 text-center space-y-3">
          <Utensils className="mx-auto h-12 w-12 text-gray-300" />
          <p className="text-sm font-bold text-gray-600">{t(lang, 'emptySent')}</p>
          <p className="text-xs text-[var(--text-muted)]">
            Hãy chọn món từ thực đơn và gửi đơn xuống bếp để theo dõi tiến độ chế biến tại đây.
          </p>
          <button type="button" onClick={onClose} className="ui-button ui-button--primary mx-auto">
            Xem thực đơn
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedRounds.map(([roundNum, roundItems]) => (
            <section key={roundNum} className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
                <span className="text-xs font-black uppercase tracking-wider text-orange-700">
                  📋 {t(lang, 'roundLabel')} #{roundNum}
                </span>
                <span className="text-[11px] font-bold text-[var(--text-muted)]">
                  {roundItems.length} món
                </span>
              </div>

              <div className="space-y-2.5">
                {roundItems.map((item, idx) => {
                  const statusInfo = STATUS_META[item.status] || STATUS_META.pending;
                  const toppingCost = (item.toppings || []).reduce((sum, tp) => sum + Number(tp.price || 0), 0);
                  const lineTotal = (Number(item.price || 0) + toppingCost) * Number(item.quantity || 1);
                  const canCheckCancel = ['awaiting_approval', 'pending'].includes(item.status);
                  const orderedAtMs = item.orderedAt ? new Date(item.orderedAt).getTime() : 0;
                  const remainingSec = orderedAtMs ? Math.ceil((cancelWindowMs - (nowMs - orderedAtMs)) / 1000) : 0;
                  const withinSelfCancel = canCheckCancel && remainingSec > 0;
                  const prepEta = getEstimatedPrepMinutes(item.itemId, menuItems, kitchenHistory);

                  return (
                    <article
                      key={item.id || `${roundNum}-${item.name}-${idx}`}
                      className={`rounded-xl border p-3 ${
                        item.status === 'cancelled'
                          ? 'border-red-200 bg-red-50/60 opacity-85'
                          : 'border-[var(--border)] bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className={`text-sm font-black ${item.status === 'cancelled' ? 'line-through text-gray-500' : 'text-gray-900'}`}>
                            {item.name} × {item.quantity}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            {item.size || 'Tiêu chuẩn'}
                            {item.addedBy ? ` · 👤 ${item.addedBy}` : ''}
                            {item.toppings?.length ? ` · + ${item.toppings.map(tp => tp.name).join(', ')}` : ''}
                          </p>
                          {item.note && (
                            <p className="mt-0.5 text-[11px] italic text-blue-600">📝 {item.note}</p>
                          )}
                        </div>
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-black flex-shrink-0 ${statusInfo.cls}`}>
                          {statusInfo.label}
                        </span>
                      </div>

                      {item.status === 'cancelled' && (item.returnReason || item.rejectionReason) && (
                        <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-red-100/80 px-2.5 py-1.5 text-[11px] font-bold text-red-800">
                          <XCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                          <span>{t(lang, 'cancelReasonLabel')}: {item.returnReason || item.rejectionReason}</span>
                        </div>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-2">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-black ${item.status === 'cancelled' ? 'text-gray-400 line-through' : 'text-[var(--brand)]'}`}>
                            {formatPrice(lineTotal)}
                          </span>
                          {['awaiting_approval', 'pending', 'cooking'].includes(item.status) && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500">
                              <Clock className="h-3 w-3" /> ~{prepEta}p
                            </span>
                          )}
                        </div>

                        {canCheckCancel && (
                          withinSelfCancel ? (
                            <button
                              type="button"
                              onClick={() => onSelfCancelItem?.(item.orderId, item.id)}
                              className="min-h-9 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-black text-red-700 hover:bg-red-100"
                            >
                              {t(lang, 'cancelSelf')} ({formatCountdown(remainingSec)})
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onRequestCancelWithStaff?.(item)}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                            >
                              <Bell className="h-3 w-3" />
                              {t(lang, 'callStaffToCancel')}
                            </button>
                          )
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </Modal>
  );
};

export default OrderTrackingModal;

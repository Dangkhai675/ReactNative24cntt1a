import React, { useEffect, useState } from 'react';
import {
  Droplets, IceCream, FileText, Utensils, CheckCircle, Users,
  Sparkles, Flame, ScrollText, Clock, Bell
} from 'lucide-react';
import { formatVietnamTime } from '../utils/restaurantSelectors';
import { t } from '../data/i18n';
import Modal from './ui/Modal';

const COOLDOWN_MS = 120000;

const QUICK_ACTIONS = [
  { id: 'water', label: 'Nước lọc', desc: 'Xin tiếp thêm nước lọc', icon: Droplets, color: 'text-blue-600' },
  { id: 'ice', label: 'Đá', desc: 'Xin thêm xô đá lạnh', icon: IceCream, color: 'text-cyan-600' },
  { id: 'napkin', label: 'Khăn', desc: 'Xin thêm khăn lạnh', icon: Sparkles, color: 'text-amber-600' },
  { id: 'tissue', label: 'Giấy', desc: 'Xin thêm giấy ăn', icon: ScrollText, color: 'text-orange-600' },
  { id: 'utensils', label: 'Đổi chén dĩa', desc: 'Đổi chén / dĩa / đũa muỗng', icon: Utensils, color: 'text-emerald-700' },
  { id: 'check', label: 'Kiểm món', desc: 'Kiểm tra lại món đã gọi', icon: CheckCircle, color: 'text-purple-700' },
  { id: 'clean', label: 'Dọn bàn', desc: 'Dọn chén dĩa trống trên bàn', icon: FileText, color: 'text-teal-700' },
  { id: 'charcoal', label: 'Thêm than/lửa', desc: 'Chỉnh lửa / thêm than lẩu nướng', icon: Flame, color: 'text-red-600' },
  { id: 'staff', label: 'Gọi nhân viên', desc: 'Gặp nhân viên hỗ trợ trực tiếp', icon: Users, color: 'text-[var(--brand)]' },
];

const REQUEST_STATUS_BADGE = {
  new: { label: 'Đã gửi · Chờ nhận', cls: 'bg-amber-100 text-amber-800' },
  open: { label: 'Đã gửi · Chờ nhận', cls: 'bg-amber-100 text-amber-800' },
  acknowledged: { label: 'Nhân viên đã nhận', cls: 'bg-blue-100 text-blue-800' },
  completed: { label: 'Đã hoàn tất', cls: 'bg-emerald-100 text-emerald-800' },
};

const ServiceCallModal = ({
  isOpen,
  onClose,
  tableId,
  serviceRequests = [],
  onCallService,
  lang = 'vi',
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isOpen) return undefined;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  const tableRequests = (serviceRequests || [])
    .filter(req => Number(req.tableId) === Number(tableId))
    .slice(0, 6);

  const getCooldownSeconds = (serviceKey) => {
    const latest = tableRequests.find(req => (req.serviceKey || req.type) === serviceKey);
    if (!latest) return 0;
    const elapsed = nowMs - new Date(latest.createdAt).getTime();
    if (elapsed >= COOLDOWN_MS) return 0;
    return Math.ceil((COOLDOWN_MS - elapsed) / 1000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t(lang, 'serviceCallTitle')}
      description="Chọn yêu cầu để gửi thẳng tới quầy POS phục vụ tại bàn."
      width="560px"
    >
      {tableRequests.length > 0 && (
        <div className="mb-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-3 space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-black text-blue-900">
            <Bell className="h-3.5 w-3.5" />
            <span>Trạng thái yêu cầu gần đây</span>
          </p>
          <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
            {tableRequests.map(req => {
              const badge = REQUEST_STATUS_BADGE[req.status] || REQUEST_STATUS_BADGE.new;
              return (
                <div key={req.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-1.5 text-xs border border-blue-100">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 truncate">{req.label || req.type}</p>
                    <p className="text-[10px] text-gray-500">{formatVietnamTime(req.createdAt)}</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-black flex-shrink-0 ${badge.cls}`}>
                    {req.status === 'acknowledged' ? t(lang, 'staffAcknowledged') : badge.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2.5">
        {QUICK_ACTIONS.map(action => {
          const Icon = action.icon;
          const cooldownSec = getCooldownSeconds(action.id);
          const isLocked = cooldownSec > 0;
          const mins = Math.floor(cooldownSec / 60);
          const secs = cooldownSec % 60;
          return (
            <button
              key={action.id}
              type="button"
              disabled={isLocked}
              onClick={() => onCallService?.({ serviceKey: action.id, label: action.desc, type: 'waiter' })}
              className={`min-h-24 rounded-2xl border p-2.5 text-left transition-all flex flex-col justify-between ${
                isLocked
                  ? 'border-gray-200 bg-gray-100 opacity-70 cursor-not-allowed'
                  : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--brand-soft)] active:scale-95'
              }`}
            >
              <Icon className={`w-5 h-5 ${action.color}`} />
              <div className="mt-2">
                <span className="block text-xs font-black text-gray-900 leading-tight">{action.label}</span>
                {isLocked ? (
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-amber-700">
                    <Clock className="h-3 w-3" />
                    {mins}:{String(secs).padStart(2, '0')}
                  </span>
                ) : (
                  <span className="mt-0.5 block text-[10px] text-[var(--text-muted)] line-clamp-1">{action.desc}</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <button type="button" onClick={onClose} className="ui-button ui-button--secondary mt-4 w-full">
        Đóng
      </button>
    </Modal>
  );
};

export default ServiceCallModal;

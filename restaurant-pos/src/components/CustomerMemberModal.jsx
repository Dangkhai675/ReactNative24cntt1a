import React, { useEffect, useState } from 'react';
import { X, Crown, Gift, Phone, Star, CheckCircle, UserPlus, History } from 'lucide-react';
import { formatPrice } from '../data/mockData';

const TIER_STYLES = {
  bronze: { label: 'Hạng Đồng', bg: 'from-amber-700 to-amber-900', badge: '🥉' },
  silver: { label: 'Hạng Bạc', bg: 'from-slate-500 to-slate-700', badge: '🥈' },
  gold: { label: 'Hạng Vàng', bg: 'from-amber-500 to-orange-600', badge: '🥇' },
  platinum: { label: 'Bạch Kim VIP', bg: 'from-indigo-600 via-purple-600 to-pink-600', badge: '💎' },
};

const CustomerMemberModal = ({
  isOpen,
  onClose,
  activeMember,
  onLookupMember,
  onRegisterMember,
  wonVouchers = [],
  appliedDiscount,
  onApplyVoucher,
  darkMode = false,
  largeText = false,
}) => {
  const [phoneInput, setPhoneInput] = useState(activeMember?.phone || '');
  const [newName, setNewName] = useState('');
  const [consentAgreed, setConsentAgreed] = useState(false);
  const [showRegister, setShowRegister] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = event => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSearch = (e) => {
    e.preventDefault();
    const found = onLookupMember(phoneInput);
    if (!found) {
      setShowRegister(true);
    } else {
      setShowRegister(false);
    }
  };

  const handleRegister = (e) => {
    e.preventDefault();
    if (!newName.trim() || !phoneInput.trim() || !consentAgreed) return;
    onRegisterMember({ name: newName, phone: phoneInput, consentAccepted: consentAgreed });
    setShowRegister(false);
    setConsentAgreed(false);
  };

  const tierCfg = activeMember ? (TIER_STYLES[activeMember.tier] || TIER_STYLES.bronze) : null;
  const cardBg = darkMode ? 'bg-gray-900 text-gray-100 border-gray-700' : 'bg-white text-gray-900 border-gray-100';
  const subBg = darkMode ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-500';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[rgba(31,27,22,0.5)] backdrop-blur-sm animate-fade-in p-0 md:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-member-title"
        tabIndex={-1}
        className={`w-full max-w-md rounded-t-[20px] md:rounded-3xl shadow-2xl border overflow-hidden flex flex-col max-h-[92dvh] md:max-h-[calc(100dvh-32px)] pb-[env(safe-area-inset-bottom)] animate-slide-up ${cardBg}`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 px-5 py-4 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center">
              <Crown className="w-5 h-5 text-yellow-300" />
            </div>
            <div>
              <h3 id="customer-member-title" className={`font-black ${largeText ? 'text-lg' : 'text-base'}`}>Thành Viên & Kho Voucher</h3>
              <p className="text-[11px] text-purple-100 font-semibold">Điểm tích lũy, lịch sử & quà vòng quay may mắn</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Đóng" className="w-11 h-11 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Tra cứu SĐT thành viên */}
          <form onSubmit={handleSearch} className="space-y-2">
            <label className={`text-xs font-bold block ${textMuted}`}>Tra cứu điểm thành viên theo Số điện thoại:</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                <input
                  type="tel"
                  inputMode="tel"
                  value={phoneInput}
                  onChange={e => setPhoneInput(e.target.value)}
                  placeholder="VD: 0987654321 hoặc SĐT mới..."
                  className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs font-bold outline-none focus:border-purple-500 ${darkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black btn-press"
              >
                Kiểm tra
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              <span className={`text-[10px] ${textMuted}`}>SĐT mẫu:</span>
              {['0987654321', '0901234567'].map(demo => (
                <button
                  key={demo}
                  type="button"
                  onClick={() => {
                    setPhoneInput(demo);
                    onLookupMember(demo);
                    setShowRegister(false);
                  }}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-500 hover:bg-purple-500/20"
                >
                  {demo}
                </button>
              ))}
            </div>
          </form>

          {/* Form đăng ký nhanh nếu SĐT chưa có */}
          {showRegister && (
            <form onSubmit={handleRegister} className={`rounded-2xl p-3.5 border space-y-2.5 ${subBg}`}>
              <p className="text-xs font-black text-purple-500 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4" /> Chưa có thẻ thành viên — Đăng ký nhận ngay 100 điểm!
              </p>
              <input
                type="text"
                required
                value={newName}
                onChange={e => setNewName(e.target.value)}
                placeholder="Nhập họ tên của bạn..."
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${darkMode ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
              />
              <label className="flex items-start gap-2 text-[11px] leading-snug cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAgreed}
                  onChange={e => setConsentAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-emerald-600"
                />
                <span>Tôi đồng ý cho nhà hàng lưu số điện thoại và họ tên để tích điểm thành viên và gửi ưu đãi.</span>
              </label>
              <button
                type="submit"
                disabled={!consentAgreed}
                className="w-full py-2.5 rounded-xl bg-emerald-600 disabled:opacity-40 text-white text-xs font-black btn-press"
              >
                Kích hoạt thẻ Thành viên (Miễn phí)
              </button>
            </form>
          )}

          {/* Thẻ thành viên đang đăng nhập */}
          {activeMember && tierCfg && (
            <div className={`rounded-3xl p-4 text-white bg-gradient-to-r ${tierCfg.bg} shadow-xl space-y-3`}>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-black bg-white/20 px-2.5 py-0.5 rounded-full uppercase">
                    {tierCfg.badge} {tierCfg.label}
                  </span>
                  <h4 className="font-black text-lg mt-1">{activeMember.name}</h4>
                  <p className="text-xs text-white/80">{activeMember.phone}</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-white/80 block">Điểm tích lũy</span>
                  <span className="font-black text-2xl text-yellow-300">{activeMember.points}</span>
                  <span className="text-[10px] block font-bold text-emerald-200">Ưu đãi thành viên -{activeMember.discount}%</span>
                </div>
              </div>

              {/* Lịch sử điểm */}
              {activeMember.history?.length > 0 && (
                <div className="bg-black/20 rounded-2xl p-2.5 space-y-1">
                  <p className="text-[10px] font-bold text-white/80 flex items-center gap-1">
                    <History className="w-3 h-3" /> Lịch sử gần đây:
                  </p>
                  {activeMember.history.slice(0, 3).map((h, i) => (
                    <div key={i} className="flex justify-between text-[11px]">
                      <span className="truncate">{h.date} · {h.action}</span>
                      <span className="font-bold text-yellow-300 flex-shrink-0">{h.points}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Kho Voucher đã quay trúng / sẵn có */}
          <div className="space-y-2">
            <h4 className="text-xs font-black flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-orange-500" />
              <span>Ví Voucher ({wonVouchers.length})</span>
            </h4>
            {wonVouchers.length === 0 ? (
              <p className={`text-xs text-center py-4 rounded-2xl border ${subBg} ${textMuted}`}>
                Chưa có voucher nào. Hãy thử Vòng Quay May Mắn nhé!
              </p>
            ) : (
              <div className="space-y-2">
                {wonVouchers.map(v => {
                  const isApplied = appliedDiscount?.code === v.code;
                  const isExpired = v.expiresAt && new Date(v.expiresAt).getTime() < Date.now();
                  const expiryLabel = v.expiresAt ? new Date(v.expiresAt).toLocaleDateString('vi-VN') : '';
                  return (
                    <div
                      key={v.id}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                        isApplied
                          ? 'border-emerald-500 bg-emerald-500/10'
                          : subBg
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-black text-orange-500 bg-orange-500/10 px-2 py-0.5 rounded-lg">
                            {v.code}
                          </span>
                          <span className="text-xs font-extrabold truncate">{v.label}</span>
                        </div>
                        <p className={`text-[10px] mt-0.5 ${textMuted}`}>
                          {v.type === 'voucher'
                            ? `Giảm thẳng ${formatPrice(v.value)}`
                            : v.type === 'discount'
                            ? `Giảm ${v.value}% hóa đơn`
                            : 'Tặng 1 món tráng miệng tại bàn'}
                          {expiryLabel ? ` · HSD: ${expiryLabel}` : ''}
                          {v.phone ? ` · SĐT ${v.phone}` : v.tableSessionId ? ' · Gắn phiên bàn' : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isExpired}
                        onClick={() => onApplyVoucher?.(v)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex-shrink-0 btn-press disabled:opacity-40 ${
                          isApplied
                            ? 'bg-emerald-600 text-white'
                            : 'bg-orange-500 hover:bg-orange-600 text-white'
                        }`}
                      >
                        {isExpired ? 'Hết hạn' : isApplied ? '✓ Đã áp' : 'Áp dụng'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerMemberModal;

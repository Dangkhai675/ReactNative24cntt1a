import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  Divide,
  Phone,
  Crown,
  Star,
  CheckCircle,
  Gift,
  X,
  Plus,
  Trash2,
  Sparkles,
  Receipt,
  Share2,
  Check,
  CreditCard,
  ArrowRight,
  Info,
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { LOYALTY_MEMBERS, formatPrice } from '../data/mockData';

// Fallback sample loyalty members
const DEFAULT_LOYALTY_MEMBERS = [
  { phone: '0901234567', name: 'Nguyễn Văn An', tier: 'gold', points: 1450, discount: 15 },
  { phone: '0987654321', name: 'Trần Thị Bình', tier: 'platinum', points: 3820, discount: 20 },
  { phone: '0912345678', name: 'Lê Minh Cường', tier: 'silver', points: 720, discount: 10 },
  { phone: '0933456789', name: 'Hoàng Mai Phương', tier: 'bronze', points: 260, discount: 5 },
  { phone: '0977112233', name: 'Đặng Quốc Huy', tier: 'platinum', points: 5100, discount: 20 },
];

export const BillSplitter = ({ table: propTable, groupMembers: propGroupMembers, onClose, onApplyDiscount }) => {
  const context = useRestaurant ? useRestaurant() : null;
  const activeTable = context?.activeTable;
  const tables = context?.tables || [];

  // Resolved table
  const table = useMemo(() => {
    if (propTable) return propTable;
    if (tables.length > 0) {
      return tables.find((t) => t.id === activeTable) || tables.find((t) => t.currentOrder?.length > 0) || tables[0];
    }
    return {
      id: 1,
      name: 'Bàn 01',
      capacity: 4,
      totalAmount: 420000,
      currentOrder: [
        { itemId: 1, name: 'Gỏi Cuốn Tôm Thịt', quantity: 2, price: 75000 },
        { itemId: 3, name: 'Cơm Gà Nướng Mật Ong', quantity: 1, price: 145000 },
        { itemId: 9, name: 'Trà Vải Đào Lạnh', quantity: 2, price: 55000 },
        { itemId: 11, name: 'Bánh Flan Caramel', quantity: 2, price: 35000 },
      ],
    };
  }, [propTable, tables, activeTable]);

  // Tab State: 'equal' (Chia đều) | 'itemized' (Chia theo món)
  const [activeTab, setActiveTab] = useState('equal');

  // Tab 1: Equal Split states
  const [splitCount, setSplitCount] = useState(table.capacity || 3);
  const [roundOption, setRoundOption] = useState(1000); // 1000, 5000, 10000, 0
  const [copiedIndex, setCopiedIndex] = useState(null);

  // Tab 2: Itemized Split members & item assignments
  const [members, setMembers] = useState(() => {
    if (propGroupMembers && propGroupMembers.length > 0) return propGroupMembers;
    return [
      { id: 'm1', name: 'Khách A (Bạn)' },
      { id: 'm2', name: 'Khách B' },
      { id: 'm3', name: 'Khách C' },
    ];
  });

  const [newMemberName, setNewMemberName] = useState('');

  // Item assignment mapping: { [orderItemIndex]: memberId | 'shared' }
  const [itemAssignments, setItemAssignments] = useState(() => {
    const initial = {};
    (table.currentOrder || []).forEach((_, idx) => {
      initial[idx] = 'shared';
    });
    return initial;
  });

  // Loyalty states
  const [phoneInput, setPhoneInput] = useState('');
  const [matchedMember, setMatchedMember] = useState(null);
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [appliedSuccess, setAppliedSuccess] = useState(false);
  const [earnedPoints, setEarnedPoints] = useState(0);

  const membersPool = LOYALTY_MEMBERS || DEFAULT_LOYALTY_MEMBERS;

  // Search loyalty member when phone changes
  useEffect(() => {
    const cleanPhone = phoneInput.trim();
    if (cleanPhone.length >= 9) {
      const found = membersPool.find((m) => m.phone === cleanPhone || m.phone.endsWith(cleanPhone));
      if (found) {
        setMatchedMember(found);
      } else {
        setMatchedMember(null);
      }
    } else {
      setMatchedMember(null);
    }
  }, [phoneInput, membersPool]);

  // Bill Financial Calculations
  const rawSubtotal = useMemo(() => {
    if (table.currentOrder && table.currentOrder.length > 0) {
      return table.currentOrder.reduce((sum, item) => sum + (item.price || 0) * (item.quantity || 1), 0);
    }
    return table.totalAmount || 0;
  }, [table]);

  const discountAmount = useMemo(() => {
    return Math.round((rawSubtotal * appliedDiscount) / 100);
  }, [rawSubtotal, appliedDiscount]);

  const afterDiscount = rawSubtotal - discountAmount;
  const vatAmount = Math.round(afterDiscount * 0.08);
  const finalTotal = afterDiscount + vatAmount;

  // Equal split per person
  const perPersonRaw = finalTotal / (splitCount || 1);
  const perPersonAmount = useMemo(() => {
    if (roundOption === 0) return Math.ceil(perPersonRaw);
    return Math.ceil(perPersonRaw / roundOption) * roundOption;
  }, [perPersonRaw, roundOption]);

  // Itemized split calculation for each member
  const memberBreakdowns = useMemo(() => {
    const numMembers = members.length || 1;
    const totals = {};
    members.forEach((m) => {
      totals[m.id] = { items: [], subtotal: 0 };
    });

    (table.currentOrder || []).forEach((item, idx) => {
      const assignedTo = itemAssignments[idx] || 'shared';
      const itemTotal = (item.price || 0) * (item.quantity || 1);

      if (assignedTo === 'shared') {
        const share = itemTotal / numMembers;
        members.forEach((m) => {
          totals[m.id].items.push({
            name: `${item.name} (chung)`,
            amount: share,
            isShared: true,
          });
          totals[m.id].subtotal += share;
        });
      } else if (totals[assignedTo]) {
        totals[assignedTo].items.push({
          name: `${item.name} x${item.quantity || 1}`,
          amount: itemTotal,
          isShared: false,
        });
        totals[assignedTo].subtotal += itemTotal;
      }
    });

    // Apply proportional discount & VAT to each member
    return members.map((m) => {
      const memberSub = totals[m.id]?.subtotal || 0;
      const ratio = rawSubtotal > 0 ? memberSub / rawSubtotal : 1 / numMembers;
      const memberDiscount = Math.round(discountAmount * ratio);
      const memberVat = Math.round(vatAmount * ratio);
      const memberFinal = memberSub - memberDiscount + memberVat;

      return {
        member: m,
        items: totals[m.id]?.items || [],
        subtotal: memberSub,
        discount: memberDiscount,
        vat: memberVat,
        finalTotal: Math.ceil(memberFinal / 1000) * 1000,
      };
    });
  }, [members, table.currentOrder, itemAssignments, rawSubtotal, discountAmount, vatAmount]);

  // Handle Add Member
  const handleAddMember = () => {
    const name = newMemberName.trim() || `Khách ${members.length + 1}`;
    const newId = `m_${Date.now()}`;
    setMembers((prev) => [...prev, { id: newId, name }]);
    setNewMemberName('');
  };

  const handleRemoveMember = (id) => {
    if (members.length <= 1) return;
    setMembers((prev) => prev.filter((m) => m.id !== id));
    // Reset any assignment pointing to removed member to 'shared'
    setItemAssignments((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((k) => {
        if (updated[k] === id) updated[k] = 'shared';
      });
      return updated;
    });
  };

  // Apply Loyalty Discount
  const handleApplyLoyaltyDiscount = () => {
    if (!matchedMember) return;
    setAppliedDiscount(matchedMember.discount);
    const calculatedPoints = Math.floor(finalTotal / 10000);
    setEarnedPoints(calculatedPoints);
    setAppliedSuccess(true);

    if (typeof onApplyDiscount === 'function') {
      onApplyDiscount(matchedMember.discount);
    }
  };

  // Quick fill phone number helper
  const handlePickSamplePhone = (phone) => {
    setPhoneInput(phone);
  };

  // Tier badge and styling
  const getTierConfig = (tier) => {
    switch (tier) {
      case 'bronze':
        return {
          label: 'Hội Viên Đồng',
          gradient: 'from-amber-700 via-amber-800 to-amber-900',
          border: 'border-amber-600',
          textColor: 'text-amber-200',
          badgeBg: 'bg-amber-600/40 text-amber-200',
        };
      case 'silver':
        return {
          label: 'Hội Viên Bạc',
          gradient: 'from-slate-500 via-gray-600 to-zinc-700',
          border: 'border-slate-400',
          textColor: 'text-slate-100',
          badgeBg: 'bg-slate-400/30 text-white',
        };
      case 'gold':
        return {
          label: 'Hội Viên Vàng',
          gradient: 'from-yellow-500 via-amber-500 to-yellow-600',
          border: 'border-yellow-300',
          textColor: 'text-yellow-100',
          badgeBg: 'bg-yellow-400/30 text-yellow-100',
        };
      case 'platinum':
        return {
          label: 'Hội Viên Bạch Kim',
          gradient: 'from-purple-700 via-indigo-700 to-purple-900',
          border: 'border-purple-400',
          textColor: 'text-purple-100',
          badgeBg: 'bg-purple-400/30 text-purple-100',
        };
      default:
        return {
          label: 'Thành Viên',
          gradient: 'from-gray-700 to-gray-800',
          border: 'border-gray-500',
          textColor: 'text-gray-200',
          badgeBg: 'bg-gray-600 text-white',
        };
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-slide-up border border-gray-100"
        style={{ maxHeight: '92vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-dark-900 via-gray-900 to-dark-800 p-5 text-white flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
                <Divide className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs uppercase font-extrabold tracking-wider text-orange-400">
                    Smart Restaurant POS
                  </span>
                  <span className="bg-white/10 px-2 py-0.5 rounded-full text-[11px] font-semibold text-gray-300">
                    {table.name}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white leading-tight">
                  Chia Hóa Đơn & Tích Điểm
                </h2>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors active:scale-95"
              title="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="flex gap-2 mt-4 bg-white/10 rounded-2xl p-1.5 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setActiveTab('equal')}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all duration-200 ${
                activeTab === 'equal'
                  ? 'bg-orange-500 text-white shadow-md'
                  : 'text-gray-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Divide className="w-4 h-4" />
              Chia đều
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('itemized')}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all duration-200 ${
                activeTab === 'itemized'
                  ? 'bg-orange-500 text-white shadow-md'
                  : 'text-gray-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Receipt className="w-4 h-4" />
              Chia theo món
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* TAB 1: CHIA ĐỀU */}
          {activeTab === 'equal' && (
            <div className="space-y-5 animate-fade-in">
              {/* Diners Count Stepper */}
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 font-bold text-gray-800 text-sm sm:text-base">
                    <Users className="w-5 h-5 text-orange-500" />
                    <span>Số người chia hóa đơn</span>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700">
                    {splitCount} người
                  </span>
                </div>

                <div className="flex items-center justify-between bg-white rounded-xl p-2 border border-gray-200">
                  <span className="text-xs text-gray-500 pl-2">Số phần cần chia:</span>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setSplitCount((c) => Math.max(1, c - 1))}
                      disabled={splitCount <= 1}
                      className="w-9 h-9 rounded-xl bg-gray-100 disabled:opacity-40 text-gray-700 hover:bg-gray-200 flex items-center justify-center font-bold text-lg active:scale-95 transition-all"
                    >
                      -
                    </button>
                    <span className="w-8 text-center font-black text-gray-900 text-lg">
                      {splitCount}
                    </span>
                    <button
                      onClick={() => setSplitCount((c) => Math.min(20, c + 1))}
                      className="w-9 h-9 rounded-xl bg-orange-500 text-white hover:bg-orange-600 flex items-center justify-center font-bold text-lg active:scale-95 transition-all shadow-md shadow-orange-500/20"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Rounding presets */}
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-xs text-gray-500">Làm tròn:</span>
                  {[
                    { label: '1.000đ', val: 1000 },
                    { label: '5.000đ', val: 5000 },
                    { label: '10.000đ', val: 10000 },
                    { label: 'Chính xác', val: 0 },
                  ].map((r) => (
                    <button
                      key={r.val}
                      onClick={() => setRoundOption(r.val)}
                      className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-all ${
                        roundOption === r.val
                          ? 'bg-orange-500 text-white shadow-sm'
                          : 'bg-gray-200/80 text-gray-700 hover:bg-gray-300'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Per Person Big Card */}
              <div className="bg-gradient-to-br from-orange-500 via-amber-500 to-orange-600 rounded-3xl p-6 text-white shadow-xl shadow-orange-500/20 text-center relative overflow-hidden">
                <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-white/10 rounded-full blur-xl pointer-events-none" />
                <span className="text-xs uppercase tracking-widest font-extrabold text-orange-100">
                  Mỗi người thanh toán
                </span>
                <div className="text-3xl sm:text-4xl font-black my-1 text-white tracking-tight">
                  {formatPrice(perPersonAmount)}
                </div>
                <p className="text-xs text-orange-100">
                  Đã bao gồm VAT 8%{appliedDiscount > 0 ? ` và ưu đãi -${appliedDiscount}%` : ''}
                </p>

                {/* Split list preview */}
                <div className="mt-5 pt-4 border-t border-white/20 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Array.from({ length: Math.min(splitCount, 6) }).map((_, i) => (
                    <div
                      key={i}
                      className="bg-white/15 rounded-xl p-2 text-left flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-white truncate">Khách #{i + 1}</span>
                      <span className="font-bold text-yellow-200">
                        {formatPrice(perPersonAmount)}
                      </span>
                    </div>
                  ))}
                  {splitCount > 6 && (
                    <div className="bg-white/10 rounded-xl p-2 text-center text-xs text-white/80 col-span-2 sm:col-span-3">
                      ... và {splitCount - 6} người khác
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CHIA THEO MÓN */}
          {activeTab === 'itemized' && (
            <div className="space-y-5 animate-fade-in">
              {/* Member Management Bar */}
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 font-bold text-gray-800 text-sm">
                    <Users className="w-4 h-4 text-orange-500" />
                    <span>Danh sách người cùng bàn ({members.length})</span>
                  </div>
                </div>

                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    placeholder="Nhập tên người bạn..."
                    className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-white rounded-xl border border-gray-200"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddMember();
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddMember}
                    className="px-4 py-2 bg-orange-500 text-white rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1 hover:bg-orange-600 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Thêm
                  </button>
                </div>

                {/* Member Badges */}
                <div className="flex flex-wrap gap-2">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-white rounded-full border border-gray-200 text-xs font-semibold text-gray-800 shadow-sm"
                    >
                      <span>👤 {m.name}</span>
                      {members.length > 1 && (
                        <button
                          onClick={() => handleRemoveMember(m.id)}
                          className="text-gray-400 hover:text-red-500 ml-1"
                          title="Xóa người này"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Items Allocation Table */}
              <div>
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                  Phân bổ món ăn cho từng người
                </h4>

                <div className="space-y-2">
                  {(table.currentOrder || []).map((item, idx) => {
                    const currentAssign = itemAssignments[idx] || 'shared';
                    const itemTotal = (item.price || 0) * (item.quantity || 1);

                    return (
                      <div
                        key={idx}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-gray-50 rounded-2xl border border-gray-100 gap-2.5"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-gray-900 truncate">
                              {item.name}
                            </span>
                            <span className="text-xs text-gray-500">x{item.quantity || 1}</span>
                          </div>
                          <span className="text-xs font-bold text-orange-600">
                            {formatPrice(itemTotal)}
                          </span>
                        </div>

                        {/* Assign dropdown */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-500 whitespace-nowrap">Người trả:</span>
                          <select
                            value={currentAssign}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItemAssignments((prev) => ({ ...prev, [idx]: val }));
                            }}
                            className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-gray-800"
                          >
                            <option value="shared">👥 Chia đều cả bàn</option>
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                👤 {m.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Members Total Breakdown Cards */}
              <div className="space-y-2.5 pt-2">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Tổng tiền mỗi người cần trả
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {memberBreakdowns.map((b) => (
                    <div
                      key={b.member.id}
                      className="p-4 bg-white rounded-2xl border border-gray-200 shadow-sm space-y-2 hover:border-orange-300 transition-all"
                    >
                      <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                        <span className="font-extrabold text-sm text-gray-900">
                          👤 {b.member.name}
                        </span>
                        <span className="font-black text-base text-orange-600">
                          {formatPrice(b.finalTotal)}
                        </span>
                      </div>

                      <div className="space-y-1 text-xs text-gray-500">
                        <div className="flex justify-between">
                          <span>Tiền món ({b.items.length} món)</span>
                          <span>{formatPrice(b.subtotal)}</span>
                        </div>
                        {b.discount > 0 && (
                          <div className="flex justify-between text-emerald-600 font-medium">
                            <span>Ưu đãi hội viên</span>
                            <span>-{formatPrice(b.discount)}</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span>VAT (8%)</span>
                          <span>+{formatPrice(b.vat)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TOTAL BILL SUMMARY SECTION */}
          <div className="bg-gray-50 rounded-2xl p-4 border border-gray-200 space-y-2 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Tổng tiền món (tạm tính)</span>
              <span className="font-semibold text-gray-900">{formatPrice(rawSubtotal)}</span>
            </div>

            {appliedDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 font-medium">
                <span>Ưu đãi thành viên ({appliedDiscount}%)</span>
                <span>-{formatPrice(discountAmount)}</span>
              </div>
            )}

            <div className="flex justify-between text-gray-600">
              <span>Thuế GTGT / VAT (8%)</span>
              <span className="font-semibold text-gray-900">+{formatPrice(vatAmount)}</span>
            </div>

            <div className="border-t border-gray-200 pt-2 flex justify-between items-center text-base sm:text-lg font-black text-gray-900">
              <span>Tổng thanh toán</span>
              <span className="text-orange-600">{formatPrice(finalTotal)}</span>
            </div>
          </div>

          {/* LOYALTY MEMBER SECTION */}
          <div className="bg-white rounded-3xl p-5 border-2 border-orange-100 shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-500" />
                <h3 className="font-black text-gray-900 text-sm sm:text-base">
                  Ưu Đãi Hội Viên & Tích Điểm
                </h3>
              </div>
              <span className="text-[11px] font-semibold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                Loyalty Panel
              </span>
            </div>

            {/* Phone Input */}
            <div>
              <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5">
                Nhập số điện thoại khách hàng
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  inputMode="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="Ví dụ: 0901234567, 0987654321..."
                  className="w-full pl-10 pr-4 py-3 bg-gray-50 rounded-2xl border border-gray-200 text-sm font-semibold text-gray-800"
                />
              </div>

              {/* Sample Quick Pick */}
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
                <span>Gợi ý SĐT mẫu:</span>
                {membersPool.slice(0, 3).map((m) => (
                  <button
                    key={m.phone}
                    type="button"
                    onClick={() => handlePickSamplePhone(m.phone)}
                    className="px-2 py-0.5 bg-gray-100 hover:bg-orange-100 hover:text-orange-700 rounded-md font-medium text-gray-600 transition-colors"
                  >
                    {m.phone} ({m.tier})
                  </button>
                ))}
              </div>
            </div>

            {/* Found Loyalty Card */}
            {matchedMember && (
              <div className="animate-fade-in space-y-3">
                {(() => {
                  const tierCfg = getTierConfig(matchedMember.tier);
                  return (
                    <div
                      className={`rounded-2xl p-4 sm:p-5 text-white bg-gradient-to-r ${tierCfg.gradient} border ${tierCfg.border} shadow-lg relative overflow-hidden`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider mb-2 bg-black/20 backdrop-blur-md">
                            <Crown className="w-3.5 h-3.5" />
                            <span>{tierCfg.label}</span>
                          </div>
                          <h4 className="font-black text-lg sm:text-xl text-white">
                            {matchedMember.name}
                          </h4>
                          <p className="text-xs text-white/80">{matchedMember.phone}</p>
                        </div>

                        <div className="text-right">
                          <span className="text-[11px] uppercase tracking-wider text-white/70 block">
                            Điểm tích lũy
                          </span>
                          <span className="text-xl sm:text-2xl font-black text-yellow-300">
                            {matchedMember.points.toLocaleString('vi-VN')}
                          </span>
                          <span className="text-[11px] text-white/80 block">điểm</span>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-white/20 flex items-center justify-between text-xs">
                        <span className="text-white/90">
                          Quyền lợi hạng: <strong>Giảm {matchedMember.discount}% tổng bill</strong>
                        </span>
                        <span className="font-bold text-yellow-200">
                          +{Math.floor(finalTotal / 10000)} điểm hóa đơn này
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Apply Button */}
                <button
                  type="button"
                  onClick={handleApplyLoyaltyDiscount}
                  className={`w-full py-3 px-5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all duration-200 shadow-md ${
                    appliedDiscount === matchedMember.discount
                      ? 'bg-emerald-600 text-white cursor-default'
                      : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white active:scale-95'
                  }`}
                >
                  {appliedDiscount === matchedMember.discount ? (
                    <>
                      <CheckCircle className="w-5 h-5 text-white" />
                      Đã áp dụng giảm {matchedMember.discount}%
                    </>
                  ) : (
                    <>
                      <Gift className="w-5 h-5" />
                      Áp dụng ưu đãi giảm {matchedMember.discount}%
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Success Animation & Point Accrual Feedback */}
            {appliedSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 animate-fade-in">
                <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center flex-shrink-0 shadow-md">
                  <Sparkles className="w-5 h-5 animate-spin" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-emerald-900">
                    Áp dụng ưu đãi thành công!
                  </p>
                  <p className="text-xs text-emerald-700 mt-0.5">
                    Hóa đơn này sẽ tích lũy thêm <strong>+{earnedPoints} điểm</strong> cho hội viên sau khi thanh toán.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-3 rounded-xl bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold text-sm transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

export default BillSplitter;

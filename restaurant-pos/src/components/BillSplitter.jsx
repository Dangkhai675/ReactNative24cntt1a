import React, { useState, useMemo, useEffect } from 'react';
import {
  Users, Divide, Phone, Crown, CheckCircle, Gift, X, Plus,
  Receipt, Sparkles, QrCode, UserCheck, Clock, ShieldCheck
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { LOYALTY_MEMBERS, formatPrice, roundToNearestThousand } from '../data/mockData';
import VietQRPaymentModal from './VietQRPaymentModal';

export const BillSplitter = ({
  table: propTable,
  groupMembers: propGroupMembers,
  mode = 'customer', // 'customer' | 'pos'
  onClose,
  onApplyDiscount,
  onCompleteFullSplitCheckout,
}) => {
  const context = (() => {
    try {
      return useRestaurant();
    } catch {
      return null;
    }
  })();

  const activeTable = context?.activeTable;
  const tables = context?.tables || [];
  const tableSessions = context?.tableSessions || [];
  const settings = context?.settings || { vatRate: 8, serviceFeePercent: 0, roundingUnit: 1000 };
  const membersPool = context?.membersList || LOYALTY_MEMBERS;
  const splitPayments = context?.splitPayments || {};
  const setSessionSplitPlan = context?.setSessionSplitPlan;
  const markSplitPartPaid = context?.markSplitPartPaid;
  const requestPaymentVerification = context?.requestPaymentVerification;
  const setTableMemberPhone = context?.setTableMemberPhone;
  const lookupMember = context?.lookupMember;
  const addToast = context?.addToast;

  const table = useMemo(() => {
    if (propTable) return propTable;
    if (tables.length > 0) {
      return tables.find(t => t.id === activeTable) || tables.find(t => t.currentOrder?.length > 0) || tables[0];
    }
    return { id: 1, name: 'Bàn 01', capacity: 4, totalAmount: 0, currentOrder: [] };
  }, [propTable, tables, activeTable]);

  const currentSession = tableSessions.find(s => s.tableId === table.id && s.status === 'open') || null;
  const sessionKey = currentSession?.id || `table-${table.id}`;
  const activeOrders = useMemo(
    () => (table.currentOrder || []).filter(item => item.status !== 'cancelled'),
    [table.currentOrder]
  );

  // 3 chế độ chia: 'equal' (Chia đều) | 'itemized' (Chia theo món) | 'by_orderer' (Chia theo người gọi)
  const [activeTab, setActiveTab] = useState('equal');
  const [splitCount, setSplitCount] = useState(Math.max(2, table.capacity || 2));
  const [roundOption, setRoundOption] = useState(1000);

  const [members, setMembers] = useState(() => {
    if (propGroupMembers && propGroupMembers.length > 0) return propGroupMembers;
    const orderers = [...new Set(activeOrders.map(it => it.addedBy).filter(Boolean))];
    if (orderers.length > 0) {
      return orderers.map((name, idx) => ({ id: `ord_${idx}`, name }));
    }
    return [
      { id: 'm1', name: 'Khách A (Bạn)' },
      { id: 'm2', name: 'Khách B' },
    ];
  });
  const [newMemberName, setNewMemberName] = useState('');
  const [itemAssignments, setItemAssignments] = useState(() => {
    const initial = {};
    activeOrders.forEach((_, idx) => {
      initial[idx] = 'shared';
    });
    return initial;
  });

  // Loyalty lookup
  const [phoneInput, setPhoneInput] = useState('');
  const [matchedMember, setMatchedMember] = useState(null);
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [appliedSuccess, setAppliedSuccess] = useState(false);
  const [earnedPoints, setEarnedPoints] = useState(0);

  // Active VietQR part
  const [qrPart, setQrPart] = useState(null);

  useEffect(() => {
    const cleanPhone = phoneInput.trim();
    if (cleanPhone.length >= 9) {
      const found = membersPool.find(m => m.phone === cleanPhone || m.phone.endsWith(cleanPhone));
      setMatchedMember(found || null);
    } else {
      setMatchedMember(null);
    }
  }, [phoneInput, membersPool]);

  const rawSubtotal = useMemo(() => {
    if (activeOrders.length > 0) {
      return activeOrders.reduce((sum, item) => {
        const toppings = (item.toppings || []).reduce((s, tp) => s + Number(tp.price || 0), 0);
        return sum + (Number(item.price || 0) + toppings) * Number(item.quantity || 1);
      }, 0);
    }
    return Number(table.totalAmount || 0);
  }, [activeOrders, table.totalAmount]);

  const discountAmount = Math.round((rawSubtotal * appliedDiscount) / 100);
  const afterDiscount = Math.max(0, rawSubtotal - discountAmount);
  const serviceFee = Math.round(afterDiscount * (Number(settings.serviceFeePercent) || 0) / 100);
  const vatAmount = settings.priceIncludesVat
    ? 0
    : Math.round((afterDiscount + serviceFee) * Number(settings.vatRate ?? 8) / 100);
  const billTotal = roundToNearestThousand(afterDiscount + serviceFee + vatAmount, settings.roundingUnit);
  const depositDeducted = Math.min(billTotal, Number(currentSession?.depositCredit || 0));
  const finalTotal = Math.max(0, billTotal - depositDeducted);

  const perPersonRaw = finalTotal / (splitCount || 1);
  const perPersonAmount = useMemo(() => {
    if (roundOption === 0) return Math.ceil(perPersonRaw);
    return Math.ceil(perPersonRaw / roundOption) * roundOption;
  }, [perPersonRaw, roundOption]);

  // Chia theo món
  const itemizedBreakdowns = useMemo(() => {
    const numMembers = members.length || 1;
    const totals = {};
    members.forEach(m => {
      totals[m.id] = { items: [], subtotal: 0 };
    });

    activeOrders.forEach((item, idx) => {
      const assignedTo = itemAssignments[idx] || 'shared';
      const toppings = (item.toppings || []).reduce((s, tp) => s + Number(tp.price || 0), 0);
      const itemTotal = (Number(item.price || 0) + toppings) * Number(item.quantity || 1);

      if (assignedTo === 'shared') {
        const share = itemTotal / numMembers;
        members.forEach(m => {
          totals[m.id].items.push({ name: `${item.name} (chung)`, amount: share });
          totals[m.id].subtotal += share;
        });
      } else if (totals[assignedTo]) {
        totals[assignedTo].items.push({ name: `${item.name} ×${item.quantity || 1}`, amount: itemTotal });
        totals[assignedTo].subtotal += itemTotal;
      }
    });

    return members.map(m => {
      const memberSub = totals[m.id]?.subtotal || 0;
      const ratio = rawSubtotal > 0 ? memberSub / rawSubtotal : 1 / numMembers;
      const memberFinal = (memberSub - discountAmount * ratio) + (serviceFee + vatAmount) * ratio;
      return {
        id: `itemized-${m.id}`,
        label: m.name,
        items: totals[m.id]?.items || [],
        subtotal: memberSub,
        amount: Math.max(0, Math.ceil(memberFinal / 1000) * 1000),
      };
    });
  }, [members, activeOrders, itemAssignments, rawSubtotal, discountAmount, serviceFee, vatAmount]);

  // Chia theo người gọi (dựa theo item.addedBy)
  const ordererBreakdowns = useMemo(() => {
    const grouped = new Map();
    activeOrders.forEach(item => {
      const who = item.addedBy || 'Khách chung';
      const toppings = (item.toppings || []).reduce((s, tp) => s + Number(tp.price || 0), 0);
      const lineTotal = (Number(item.price || 0) + toppings) * Number(item.quantity || 1);
      if (!grouped.has(who)) grouped.set(who, { items: [], subtotal: 0 });
      grouped.get(who).items.push({ name: `${item.name} ×${item.quantity || 1}`, amount: lineTotal });
      grouped.get(who).subtotal += lineTotal;
    });
    if (grouped.size === 0) {
      grouped.set('Khách chung', { items: [], subtotal: rawSubtotal });
    }
    const entries = [...grouped.entries()];
    return entries.map(([who, data], idx) => {
      const ratio = rawSubtotal > 0 ? data.subtotal / rawSubtotal : 1 / entries.length;
      const finalPart = (data.subtotal - discountAmount * ratio) + (serviceFee + vatAmount) * ratio;
      return {
        id: `orderer-${who}-${idx}`,
        label: who,
        items: data.items,
        subtotal: data.subtotal,
        amount: Math.max(0, Math.ceil(finalPart / 1000) * 1000),
      };
    });
  }, [activeOrders, rawSubtotal, discountAmount, serviceFee, vatAmount]);

  const currentParts = useMemo(() => {
    const savedParts = splitPayments[sessionKey]?.parts || [];
    const mergeStatus = (part) => {
      const prev = savedParts.find(p => p.id === part.id);
      return prev ? { ...part, status: prev.status, method: prev.method, paidAt: prev.paidAt, claimedAt: prev.claimedAt } : { ...part, status: 'unpaid' };
    };
    if (activeTab === 'equal') {
      return Array.from({ length: splitCount }).map((_, i) => mergeStatus({
        id: `equal-${splitCount}-${i + 1}`,
        label: `Phần #${i + 1}`,
        amount: perPersonAmount,
      }));
    }
    if (activeTab === 'itemized') {
      return itemizedBreakdowns.map(mergeStatus);
    }
    return ordererBreakdowns.map(mergeStatus);
  }, [activeTab, splitCount, perPersonAmount, itemizedBreakdowns, ordererBreakdowns, splitPayments, sessionKey]);

  const syncPlanToStore = (partsList) => {
    setSessionSplitPlan?.(sessionKey, {
      mode: activeTab,
      total: finalTotal,
      parts: partsList,
    });
  };

  useEffect(() => {
    if (!setSessionSplitPlan || currentParts.length === 0) return;
    const saved = splitPayments[sessionKey];
    const sameMode = saved?.mode === activeTab;
    const sameLength = saved?.parts?.length === currentParts.length;
    const sameAmounts = sameLength && saved.parts.every((p, idx) => p.id === currentParts[idx].id && p.amount === currentParts[idx].amount);
    if (!sameMode || !sameAmounts) {
      syncPlanToStore(currentParts);
    }
  }, [activeTab, currentParts, sessionKey]);

  const paidAmountTotal = currentParts
    .filter(p => p.status === 'paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const pendingVerificationCount = currentParts.filter(p => p.status === 'pending_verification').length;
  const remainingAmount = Math.max(0, finalTotal - paidAmountTotal);
  const isFullyPaid = finalTotal > 0 && paidAmountTotal >= finalTotal;

  const handleAddMember = () => {
    const name = newMemberName.trim() || `Khách ${members.length + 1}`;
    setMembers(prev => [...prev, { id: `m_${Date.now()}`, name }]);
    setNewMemberName('');
  };

  const handleRemoveMember = (id) => {
    if (members.length <= 1) return;
    setMembers(prev => prev.filter(m => m.id !== id));
    setItemAssignments(prev => {
      const updated = { ...prev };
      Object.keys(updated).forEach(k => {
        if (updated[k] === id) updated[k] = 'shared';
      });
      return updated;
    });
  };

  const handleApplyLoyaltyDiscount = () => {
    if (!matchedMember) return;
    setAppliedDiscount(matchedMember.discount);
    const calculatedPoints = Math.floor(finalTotal / 10000);
    setEarnedPoints(calculatedPoints);
    setAppliedSuccess(true);
    lookupMember?.(matchedMember.phone);
    setTableMemberPhone?.(sessionKey, matchedMember.phone);
    onApplyDiscount?.(matchedMember.discount);
  };

  const handleOpenPartQR = (part) => {
    syncPlanToStore(currentParts);
    setQrPart(part);
  };

  const renderPartActions = (part) => {
    if (part.status === 'paid') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-black text-emerald-800">
          <CheckCircle className="w-3.5 h-3.5" /> Đã thanh toán
        </span>
      );
    }
    if (mode === 'customer') {
      return (
        <div className="flex items-center gap-1.5">
          {part.status === 'pending_verification' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">
              <Clock className="w-3 h-3" /> Chờ đối soát
            </span>
          )}
          <button
            type="button"
            disabled={part.amount <= 0}
            onClick={() => handleOpenPartQR(part)}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 px-3 py-1.5 text-[11px] font-black text-white"
          >
            <QrCode className="w-3.5 h-3.5" /> QR phần này
          </button>
        </div>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {part.status === 'pending_verification' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
            Khách báo đã CK
          </span>
        )}
        <button
          type="button"
          onClick={() => handleOpenPartQR(part)}
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800"
        >
          QR
        </button>
        <button
          type="button"
          onClick={() => markSplitPartPaid?.(sessionKey, part.id, 'cash')}
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1.5 text-[11px] font-black text-white"
        >
          Xác nhận đã thu
        </button>
      </div>
    );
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
        <div className="bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 p-5 text-white flex-shrink-0">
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
                  Chia Hóa Đơn & Thanh Toán Từng Phần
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

          {/* 3 Navigation Tabs */}
          <div className="grid grid-cols-3 gap-1.5 mt-4 bg-white/10 rounded-2xl p-1.5 backdrop-blur-md">
            {[
              { id: 'equal', label: 'Chia đều', icon: Divide },
              { id: 'itemized', label: 'Chia theo món', icon: Receipt },
              { id: 'by_orderer', label: 'Theo người gọi', icon: UserCheck },
            ].map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    activeTab === tab.id
                      ? 'bg-orange-500 text-white shadow-md'
                      : 'text-gray-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Thanh tiến độ đã thu các phần */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="font-bold text-gray-700">Đã thu: </span>
              <span className="font-black text-emerald-700">{formatPrice(paidAmountTotal)}</span>
              <span className="text-gray-500"> / {formatPrice(finalTotal)}</span>
              {pendingVerificationCount > 0 && (
                <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  {pendingVerificationCount} phần chờ đối soát
                </span>
              )}
            </div>
            <span className={`font-black ${remainingAmount === 0 ? 'text-emerald-700' : 'text-orange-700'}`}>
              {remainingAmount === 0 ? '✓ Đã đủ tiền' : `Còn thiếu: ${formatPrice(remainingAmount)}`}
            </span>
          </div>

          {/* TAB 1: CHIA ĐỀU */}
          {activeTab === 'equal' && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 font-bold text-gray-800 text-sm">
                    <Users className="w-5 h-5 text-orange-500" />
                    <span>Số người chia hóa đơn</span>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700">
                    {splitCount} phần
                  </span>
                </div>

                <div className="flex items-center justify-between bg-white rounded-xl p-2 border border-gray-200">
                  <span className="text-xs text-gray-500 pl-2">Số phần cần chia:</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSplitCount(c => Math.max(1, c - 1))}
                      disabled={splitCount <= 1}
                      className="w-9 h-9 rounded-xl bg-gray-100 disabled:opacity-40 text-gray-700 font-bold text-lg"
                    >
                      -
                    </button>
                    <span className="w-8 text-center font-black text-gray-900 text-lg">{splitCount}</span>
                    <button
                      type="button"
                      onClick={() => setSplitCount(c => Math.min(20, c + 1))}
                      className="w-9 h-9 rounded-xl bg-orange-500 text-white font-bold text-lg"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-gray-500">Làm tròn:</span>
                  {[
                    { label: '1.000đ', val: 1000 },
                    { label: '5.000đ', val: 5000 },
                    { label: '10.000đ', val: 10000 },
                    { label: 'Chính xác', val: 0 },
                  ].map(r => (
                    <button
                      key={r.val}
                      type="button"
                      onClick={() => setRoundOption(r.val)}
                      className={`text-xs px-2.5 py-1 rounded-lg font-medium ${
                        roundOption === r.val ? 'bg-orange-500 text-white' : 'bg-gray-200/80 text-gray-700'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {currentParts.map(part => (
                  <div key={part.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm">
                    <div>
                      <p className="text-sm font-black text-gray-900">{part.label}</p>
                      <p className="text-sm font-black text-orange-600">{formatPrice(part.amount)}</p>
                    </div>
                    {renderPartActions(part)}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: CHIA THEO MÓN */}
          {activeTab === 'itemized' && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-3">
                <div className="flex items-center gap-2 font-bold text-gray-800 text-sm">
                  <Users className="w-4 h-4 text-orange-500" />
                  <span>Danh sách người cùng bàn ({members.length})</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newMemberName}
                    onChange={e => setNewMemberName(e.target.value)}
                    placeholder="Nhập tên người bạn..."
                    className="flex-1 px-3.5 py-2 text-xs bg-white rounded-xl border border-gray-200"
                    onKeyDown={e => { if (e.key === 'Enter') handleAddMember(); }}
                  />
                  <button type="button" onClick={handleAddMember} className="px-4 py-2 bg-orange-500 text-white rounded-xl font-bold text-xs flex items-center gap-1">
                    <Plus className="w-4 h-4" /> Thêm
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {members.map(m => (
                    <div key={m.id} className="inline-flex items-center gap-1.5 px-3 py-1 bg-white rounded-full border border-gray-200 text-xs font-semibold text-gray-800">
                      <span>👤 {m.name}</span>
                      {members.length > 1 && (
                        <button type="button" onClick={() => handleRemoveMember(m.id)} className="text-gray-400 hover:text-red-500">
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {activeOrders.map((item, idx) => {
                  const toppings = (item.toppings || []).reduce((s, tp) => s + Number(tp.price || 0), 0);
                  const itemTotal = (Number(item.price || 0) + toppings) * Number(item.quantity || 1);
                  return (
                    <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-gray-50 rounded-2xl border border-gray-100 gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-xs text-gray-900 truncate">{item.name} ×{item.quantity || 1}</p>
                        <span className="text-xs font-bold text-orange-600">{formatPrice(itemTotal)}</span>
                      </div>
                      <select
                        value={itemAssignments[idx] || 'shared'}
                        onChange={e => setItemAssignments(prev => ({ ...prev, [idx]: e.target.value }))}
                        className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-gray-800"
                      >
                        <option value="shared">👥 Chia đều cả bàn</option>
                        {members.map(m => (
                          <option key={m.id} value={m.id}>👤 {m.name}</option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2">
                {currentParts.map(part => (
                  <div key={part.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm">
                    <div>
                      <p className="text-sm font-black text-gray-900">👤 {part.label}</p>
                      <p className="text-xs text-gray-500">{part.items?.length || 0} món · <b className="text-orange-600">{formatPrice(part.amount)}</b></p>
                    </div>
                    {renderPartActions(part)}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: CHIA THEO NGƯỜI GỌI */}
          {activeTab === 'by_orderer' && (
            <div className="space-y-3">
              <p className="text-xs text-gray-600">
                Tự động gom món theo tên người đã thêm món vào giỏ nhóm (<code className="bg-gray-100 px-1 rounded">addedBy</code>):
              </p>
              {currentParts.map(part => (
                <div key={part.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
                    <div>
                      <p className="text-sm font-black text-gray-900">👤 {part.label}</p>
                      <p className="text-base font-black text-orange-600">{formatPrice(part.amount)}</p>
                    </div>
                    {renderPartActions(part)}
                  </div>
                  <div className="space-y-1 text-xs text-gray-600">
                    {(part.items || []).map((it, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span className="truncate pr-2">{it.name}</span>
                        <span className="font-bold flex-shrink-0">{formatPrice(it.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Tóm tắt hóa đơn */}
          <div className="bg-gray-50 rounded-2xl p-4 border border-gray-200 space-y-1.5 text-xs">
            <div className="flex justify-between text-gray-600">
              <span>Tạm tính món</span>
              <span className="font-semibold text-gray-900">{formatPrice(rawSubtotal)}</span>
            </div>
            {appliedDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 font-medium">
                <span>Ưu đãi thành viên ({appliedDiscount}%)</span>
                <span>-{formatPrice(discountAmount)}</span>
              </div>
            )}
            {serviceFee > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Phí phục vụ ({settings.serviceFeePercent}%)</span>
                <span>+{formatPrice(serviceFee)}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-600">
              <span>VAT ({settings.vatRate ?? 8}%)</span>
              <span>{settings.priceIncludesVat ? 'Đã gồm' : `+${formatPrice(vatAmount)}`}</span>
            </div>
            <div className="border-t border-gray-200 pt-2 flex justify-between items-center text-sm font-black text-gray-900">
              <span>Tổng hóa đơn bàn</span>
              <span className="text-orange-600 text-base">{formatPrice(finalTotal)}</span>
            </div>
          </div>

          {/* Tra cứu thành viên */}
          <div className="bg-white rounded-3xl p-4 border-2 border-orange-100 space-y-3">
            <div className="flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-500" />
              <h3 className="font-black text-gray-900 text-sm">Ưu Đãi Thành Viên (5%–20%) & Tích Điểm</h3>
            </div>
            <div className="relative">
              <Phone className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                inputMode="tel"
                value={phoneInput}
                onChange={e => setPhoneInput(e.target.value)}
                placeholder="Nhập SĐT (VD: 0901234567, 0987654321)..."
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 rounded-2xl border border-gray-200 text-xs font-semibold text-gray-800"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
              <span>SĐT mẫu:</span>
              {membersPool.slice(0, 3).map(m => (
                <button
                  key={m.phone}
                  type="button"
                  onClick={() => setPhoneInput(m.phone)}
                  className="px-2 py-0.5 bg-gray-100 hover:bg-orange-100 rounded-md font-medium text-gray-700"
                >
                  {m.phone} ({m.discount}%)
                </button>
              ))}
            </div>
            {matchedMember && (
              <div className="rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 p-3.5 text-white flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-black">{matchedMember.name} · {matchedMember.tier?.toUpperCase()}</p>
                  <p className="text-[11px] text-white/90">Giảm {matchedMember.discount}% · +{Math.floor(finalTotal / 10000)} điểm</p>
                </div>
                <button
                  type="button"
                  onClick={handleApplyLoyaltyDiscount}
                  className="rounded-xl bg-white px-3 py-1.5 text-xs font-black text-orange-700"
                >
                  {appliedDiscount === matchedMember.discount ? '✓ Đã áp' : 'Áp dụng'}
                </button>
              </div>
            )}
            {appliedSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 flex items-center gap-2 text-xs text-emerald-800 font-bold">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>Đã áp ưu đãi -{appliedDiscount}% · Sẽ cộng +{earnedPoints} điểm khi chốt bill!</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          {mode === 'pos' && (
            <button
              type="button"
              disabled={!isFullyPaid}
              onClick={() => {
                onCompleteFullSplitCheckout?.({ discountPercent: appliedDiscount, memberPhone: matchedMember?.phone });
                onClose?.();
              }}
              className="flex-1 min-h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 disabled:text-gray-600 px-4 text-xs font-black text-white flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              {isFullyPaid ? 'Đóng hóa đơn (Đã thu đủ)' : `Chờ thu đủ (${formatPrice(remainingAmount)} còn lại)`}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold text-xs"
          >
            Đóng
          </button>
        </div>
      </div>

      {qrPart && (
        <VietQRPaymentModal
          isOpen={Boolean(qrPart)}
          tableNumber={table.id}
          orderId={`CHIA-${table.id}-${qrPart.id.slice(-4).toUpperCase()}`}
          amount={qrPart.amount}
          mode={mode}
          allowTip={mode === 'customer'}
          splitLabel={qrPart.label}
          onNotifyTransfer={(info) => {
            requestPaymentVerification?.({
              tableId: table.id,
              amount: info.amount,
              tipAmount: info.tipAmount,
              transferContent: info.transferContent,
              splitPartId: qrPart.id,
              splitLabel: qrPart.label,
            });
            addToast?.(`Đã báo thu ngân đối soát phần "${qrPart.label}".`, 'info');
          }}
          onSuccess={() => {
            markSplitPartPaid?.(sessionKey, qrPart.id, 'transfer');
          }}
          onClose={() => setQrPart(null)}
        />
      )}
    </div>
  );
};

export default BillSplitter;

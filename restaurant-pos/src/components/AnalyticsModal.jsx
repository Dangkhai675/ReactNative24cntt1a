import React, { useMemo, useState } from 'react';
import {
  TrendingUp, AlertTriangle, ShieldCheck, X, Flame, Clock,
  Users, Download, DollarSign, Star
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { formatPrice, getLocalDateKey } from '../data/mockData';
import { getVietnamHour, getVietnamPeriodBounds, VN_TIME_ZONE } from '../utils/restaurantSelectors';
import Modal, { useModalPresence } from './ui/Modal';
import Button from './ui/Button';

const PERIODS = {
  day: { label: 'Hôm nay' },
  week: { label: 'Tuần này' },
  month: { label: 'Tháng này' },
};

const AnalyticsModal = ({ isOpen, onClose }) => {
  const { invoices, tables, staffAccounts, menuItems, ingredients, privateReviews = [], addToast } = useRestaurant();
  const isPresent = useModalPresence(isOpen);
  const [activeTab, setActiveTab] = useState('hourly'); // 'hourly' | 'staff' | 'margin' | 'inventory'
  const [period, setPeriod] = useState('day');

  const bounds = getVietnamPeriodBounds(period);
  const paidInRange = invoices.filter(invoice => {
    const createdAt = new Date(invoice.createdAt).getTime();
    return invoice.status === 'paid' && createdAt >= bounds.start.getTime() && createdAt <= bounds.end.getTime();
  });
  const paidInPreviousRange = invoices.filter(invoice => {
    const createdAt = new Date(invoice.createdAt).getTime();
    return invoice.status === 'paid' && createdAt >= bounds.previousStart.getTime() && createdAt < bounds.previousEnd.getTime();
  });
  const periodRevenue = paidInRange.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0);
  const previousRevenue = paidInPreviousRange.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0);
  const revenueChange = previousRevenue > 0 ? ((periodRevenue - previousRevenue) / previousRevenue) * 100 : null;

  const hourlyRevenue = useMemo(() => {
    const totals = new Map();
    paidInRange.forEach(invoice => {
      const date = new Date(invoice.createdAt);
      const vietnamHour = getVietnamHour(date);
      const key = period === 'day' ? vietnamHour : getLocalDateKey(date);
      const label = period === 'day'
        ? `${String(vietnamHour).padStart(2, '0')}:00`
        : new Intl.DateTimeFormat('vi-VN', {
          timeZone: VN_TIME_ZONE,
          day: '2-digit',
          month: '2-digit',
        }).format(date);
      const bucket = totals.get(key) || { key, label, revenue: 0 };
      bucket.revenue += Number(invoice.total || 0);
      totals.set(key, bucket);
    });
    return [...totals.values()].sort((a, b) => (a.key > b.key ? 1 : a.key < b.key ? -1 : 0));
  }, [paidInRange, period]);
  const maxHourlyRevenue = Math.max(1, ...hourlyRevenue.map(bucket => bucket.revenue));
  const peakBucket = hourlyRevenue.reduce((peak, bucket) => bucket.revenue > (peak?.revenue || 0) ? bucket : peak, null);

  const topSellers = useMemo(() => {
    const totals = new Map();
    paidInRange.forEach(invoice => {
      (invoice.items || []).filter(item => item.status !== 'cancelled').forEach(item => {
        const quantity = Number(item.quantity || 0);
        const toppingCost = (item.toppings || []).reduce((sum, topping) => sum + Number(topping.price || 0), 0);
        const price = Number(item.price ?? item.unitPrice ?? 0);
        const itemSales = totals.get(item.name) || { name: item.name, quantity: 0, revenue: 0 };
        itemSales.quantity += quantity;
        itemSales.revenue += (price + toppingCost) * quantity;
        totals.set(item.name, itemSales);
      });
    });
    return [...totals.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  }, [paidInRange]);

  const staffRevenue = useMemo(() => {
    const totals = new Map();
    paidInRange.forEach(invoice => {
      const cashierName = invoice.cashierName || 'Chưa xác định';
      totals.set(cashierName, (totals.get(cashierName) || 0) + Number(invoice.total || 0));
    });
    return staffAccounts.map(staff => ({
      ...staff,
      periodRevenue: totals.get(staff.name) || 0,
    })).filter(staff => staff.periodRevenue > 0);
  }, [paidInRange, staffAccounts]);

  if (!isPresent) return null;

  // Tính biên lợi nhuận giả lập theo giá bán & chi phí nguyên liệu ước tính
  const marginItems = menuItems
    .map(m => {
      const estCost = Math.round(m.price * (m.category === 'drinks' ? 0.25 : m.category === 'hotpot' ? 0.58 : 0.42));
      const profit = m.price - estCost;
      const marginPct = Math.round((profit / m.price) * 100);
      return { ...m, estCost, profit, marginPct };
    })
    .sort((a, b) => b.marginPct - a.marginPct);

  // Xuất file Excel CSV UTF-8 BOM
  const handleExportExcel = () => {
    const rows = [
      ['BAO CAO DOANH THU SMART RESTAURANT POS', PERIODS[period].label],
      ['Doanh thu tong', periodRevenue],
      ['So don hoan thanh', paidInRange.length],
      [],
      [period === 'day' ? 'KHUNG GIO' : 'NGAY', 'DOANH THU (VND)'],
      ...hourlyRevenue.map(bucket => [bucket.label, bucket.revenue]),
      [],
      ['NHAN VIEN', 'CHUC VU', 'DOANH THU GHI NHAN (VND)'],
      ...staffRevenue.map(staff => [staff.name, staff.title, staff.periodRevenue]),
      [],
      ['MON BAN CHAY', 'SO LUONG', 'DOANH THU (VND)'],
      ...topSellers.map(item => [item.name, item.quantity, item.revenue]),
      [],
      ['MON AN', 'GIA BAN', 'GIA VON UOC TINH', 'BIEN LOI NHUAN (%)'],
      ...marginItems.map(m => [m.name, m.price, m.estCost, `${m.marginPct}%`]),
    ];

    const csvContent = '\uFEFF' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BaoCao_DoanhThu_${period}_${getLocalDateKey(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('📊 Đã xuất file báo cáo Excel (.csv) thành công!', 'success');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Báo cáo nâng cao"
      description="Doanh thu theo thời gian, nhân viên, biên lợi nhuận và cảnh báo kho."
      width="1100px"
      className="animate-scale-up"
      footer={<div className="flex justify-end"><Button variant="secondary" onClick={onClose}>Đóng báo cáo</Button></div>}
    >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex bg-[var(--bg)] p-1 rounded-xl text-sm font-bold">
              {Object.entries(PERIODS).map(([key, obj]) => (
                <button
                  key={key}
                  onClick={() => setPeriod(key)}
                  className={`min-h-10 px-3 rounded-lg transition-all ${
                    period === key ? 'bg-[var(--brand-soft)] text-[#8A3100] border border-[var(--brand)]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {obj.label}
                </button>
              ))}
          </div>
          <Button size="sm" onClick={handleExportExcel}><Download className="w-4 h-4" />Xuất Excel</Button>
        </div>

        {/* 3 Thẻ thống kê tổng quan */}
        <div className="p-4 bg-gray-50 border-b border-gray-100 grid grid-cols-3 gap-3">
          <div className="bg-white p-3 rounded-2xl border border-gray-200">
            <span className="text-[11px] font-bold text-gray-500">Doanh thu ({PERIODS[period].label})</span>
            <div className="text-lg sm:text-xl font-black text-emerald-600 mt-0.5">{formatPrice(periodRevenue)}</div>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full inline-block mt-1 ${
              revenueChange === null ? 'text-gray-500 bg-gray-100' : revenueChange < 0 ? 'text-red-700 bg-red-50' : 'text-emerald-700 bg-emerald-50'
            }`}>
              {revenueChange === null
                ? '—'
                : `${revenueChange >= 0 ? '↑' : '↓'} ${Math.abs(revenueChange).toFixed(1)}% so với kỳ trước`}
            </span>
          </div>

          <div className="bg-white p-3 rounded-2xl border border-gray-200">
            <span className="text-[11px] font-bold text-gray-500">Đơn hoàn thành</span>
            <div className="text-lg sm:text-xl font-black text-blue-600 mt-0.5">{paidInRange.length} đơn</div>
            <span className="text-[10px] text-gray-500 mt-1 block">
              {peakBucket ? `${period === 'day' ? 'Giờ' : 'Ngày'} cao điểm: ${peakBucket.label}` : 'Chưa có đơn trong kỳ'}
            </span>
          </div>

          <div className="bg-white p-3 rounded-2xl border border-gray-200">
            <span className="text-[11px] font-bold text-gray-500">Bàn hoạt động</span>
            <div className="text-lg sm:text-xl font-black text-primary-600 mt-0.5">
              {tables.filter(t => t.status === 'occupied' || t.status === 'attention').length} / {tables.length} bàn
            </div>
            <span className="text-[10px] text-gray-500 mt-1 block">Cảnh báo kho: {ingredients.filter(i => i.stock <= i.min).length} NL</span>
          </div>
        </div>

        {/* Tabs chuyển đổi */}
        <div className="px-5 pt-3 border-b border-gray-200 flex gap-4 text-xs font-bold overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('hourly')}
            className={`pb-2 border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'hourly' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500'
            }`}
          >
            <Clock className="w-3.5 h-3.5" /> Giờ cao điểm
          </button>
          <button
            onClick={() => setActiveTab('staff')}
            className={`pb-2 border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'staff' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Theo Nhân viên
          </button>
          <button
            onClick={() => setActiveTab('margin')}
            className={`pb-2 border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'margin' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" /> Món lãi cao / thấp
          </button>
          <button
            onClick={() => setActiveTab('inventory')}
            className={`pb-2 border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'inventory' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Cảnh báo kho ({ingredients.filter(i => i.stock <= i.min).length})
          </button>
          <button
            onClick={() => setActiveTab('reviews')}
            className={`pb-2 border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'reviews' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500'
            }`}
          >
            <Star className="w-3.5 h-3.5 text-amber-500" /> Đánh giá khách ({privateReviews.length})
          </button>
        </div>

        {/* Nội dung Tab */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'hourly' && (
            <div className="space-y-2.5">
              <p className="text-xs text-gray-500 mb-2">
                Phân bổ doanh thu theo {period === 'day' ? 'giờ' : 'ngày'} ({PERIODS[period].label}):
              </p>
              {hourlyRevenue.length === 0 ? (
                <p className="text-center text-gray-400 py-8">Chưa có hóa đơn đã thanh toán trong kỳ.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 items-end">
                  {hourlyRevenue.map((bucket, i) => {
                    const percent = Math.round((bucket.revenue / maxHourlyRevenue) * 100);
                    const isPeak = peakBucket?.key === bucket.key;
                    return (
                      <div key={i} className="group min-w-0 flex flex-col items-center gap-2" title={`${bucket.label}: ${formatPrice(bucket.revenue)}`}>
                        <span className="w-full text-center text-xs font-bold text-[var(--text)] tabular-nums truncate">{formatPrice(bucket.revenue)}</span>
                        <div className="flex h-40 w-full items-end rounded-lg bg-[var(--bg)] p-1">
                          <div
                            className="w-full rounded-md transition-all duration-300 group-hover:brightness-90"
                            style={{
                              height: `${Math.max(percent, 4)}%`,
                              backgroundColor: isPeak ? '#B74608' : 'var(--brand)',
                            }}
                            aria-label={`${bucket.label}: ${formatPrice(bucket.revenue)}`}
                          />
                        </div>
                        <span className="text-xs text-[var(--text-muted)]">{bucket.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {topSellers.length > 0 && (
                <div className="pt-4 mt-4 border-t border-gray-200">
                  <p className="text-xs font-black text-gray-700 mb-2">Món bán chạy trong kỳ</p>
                  <div className="space-y-2">
                    {topSellers.map((item, index) => (
                      <div key={item.name} className="flex items-center justify-between gap-3 text-xs">
                        <span className="truncate text-gray-700"><b className="text-orange-600 mr-1">{index + 1}.</b>{item.name} × {item.quantity}</span>
                        <span className="font-bold text-gray-900 flex-shrink-0">{formatPrice(item.revenue)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'staff' && (
            <div className="space-y-2.5">
              <p className="text-xs text-gray-500 mb-2">Doanh thu ghi nhận theo từng nhân viên thu ngân / phục vụ:</p>
              {staffRevenue.map(s => (
                <div key={s.id} className="p-3.5 bg-gray-50 rounded-2xl border border-gray-200 flex items-center justify-between">
                  <div>
                    <h4 className="font-black text-xs text-dark-900">{s.name}</h4>
                    <p className="text-[11px] text-gray-500">{s.title} · Tổng giờ công: {s.totalHours}h</p>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-sm text-emerald-600">{formatPrice(s.periodRevenue)}</div>
                    <span className="text-[10px] text-gray-500">Doanh số kỳ chọn</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'margin' && (
            <div className="space-y-2.5">
              <p className="text-xs text-gray-500 mb-2">Xếp hạng món theo biên lợi nhuận (Cao nhất trên cùng → Thấp nhất bên dưới):</p>
              {marginItems.map(m => (
                <div key={m.id} className="p-3 bg-gray-50 rounded-2xl border border-gray-200 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <h4 className="font-black text-dark-900">{m.name}</h4>
                    <p className="text-[11px] text-gray-500">Giá bán: {formatPrice(m.price)} · Giá vốn ước tính: {formatPrice(m.estCost)}</p>
                  </div>
                  <div className="text-right">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-black ${
                      m.marginPct >= 65 ? 'bg-emerald-100 text-emerald-700' : m.marginPct >= 50 ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-800'
                    }`}>
                      Lãi {m.marginPct}% ({formatPrice(m.profit)})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'inventory' && (
            <div className="space-y-2">
              {ingredients.map(ing => {
                const isLow = ing.stock <= ing.min;
                return (
                  <div key={ing.id} className={`p-3 rounded-2xl border flex items-center justify-between ${isLow ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${isLow ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
                        {isLow ? <AlertTriangle className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                      </div>
                      <div>
                        <h4 className="font-bold text-xs text-dark-900">{ing.name}</h4>
                        <span className="text-[11px] text-gray-600">Tồn: <b>{ing.stock} {ing.unit}</b> (Tối thiểu {ing.min} {ing.unit})</span>
                      </div>
                    </div>
                    <span className={`text-xs font-black px-2.5 py-1 rounded-xl ${isLow ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'}`}>
                      {isLow ? '⚠️ Cần nhập thêm' : 'Đủ hàng'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="space-y-3">
              {privateReviews.length === 0 ? (
                <p className="text-center text-gray-400 py-8 text-xs">Chưa có đánh giá hoặc góp ý riêng nào từ khách hàng.</p>
              ) : (
                privateReviews.map(rev => (
                  <div key={rev.id} className="rounded-2xl border border-gray-200 bg-gray-50 p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-gray-900">{rev.tableName || 'Khách bàn'}</span>
                      <span className="font-bold text-amber-600">
                        🍽️ Món: {rev.foodRating}/5 · 🙋 Phục vụ: {rev.serviceRating}/5
                      </span>
                    </div>
                    {rev.itemRatings?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {rev.itemRatings.map(it => (
                          <span key={it.itemId} className="rounded-full bg-white border border-gray-200 px-2 py-0.5 text-[11px] font-semibold">
                            {it.name}: ⭐ {it.rating}/5
                          </span>
                        ))}
                      </div>
                    )}
                    {rev.tags?.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {rev.tags.map(tag => (
                          <span key={tag} className="rounded-full bg-orange-100 text-orange-800 px-2 py-0.5 text-[10px] font-bold">{tag}</span>
                        ))}
                      </div>
                    )}
                    {rev.comment && (
                      <p className="rounded-xl bg-white p-2.5 border border-gray-200 italic text-gray-700">
                        “{rev.comment}”
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

    </Modal>
  );
};

export default AnalyticsModal;

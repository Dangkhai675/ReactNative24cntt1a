import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChefHat, CheckCircle, Clock, Bell, Flame, AlertTriangle, Utensils,
  RefreshCw, Printer, Wine, Coffee, Filter, X, Check, ToggleLeft, ToggleRight,
  Sparkles, ShieldAlert, FileText, ArrowRight, Volume2, VolumeX, RotateCcw
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';

// Hook đếm thời gian chờ thực tế và xác định mức độ khẩn cấp (FIFO Urgency)
const useTimer = (createdAt) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const update = () => {
      setElapsed(Math.floor((Date.now() - new Date(createdAt)) / 1000));
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [createdAt]);

  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const display = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // Cảnh báo màu sắc: < 10p: Xanh | 10-15p: Vàng | > 15p: Đỏ nhấp nháy (Trễ quy định)
  const urgency = minutes >= 15 ? 'critical' : minutes >= 10 ? 'warning' : 'normal';

  return { display, urgency, minutes };
};

const TimerDisplay = ({ createdAt }) => {
  const { display, urgency, minutes } = useTimer(createdAt);
  const configs = {
    normal: {
      color: 'text-emerald-400 bg-emerald-950/60 border-emerald-500/40',
      badge: 'Đúng giờ',
      icon: <Clock className="w-3.5 h-3.5" />,
    },
    warning: {
      color: 'text-amber-300 bg-amber-950/70 border-amber-500/50',
      badge: 'Cảnh báo > 10p',
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
    },
    critical: {
      color: 'text-red-400 bg-red-950/90 border-red-500/80 animate-pulse',
      badge: '🚨 TRỄ QUY ĐỊNH (>15p)',
      icon: <Flame className="w-4 h-4 text-red-400" />,
    },
  };

  const cfg = configs[urgency];

  return (
    <div className="flex flex-col items-end gap-1">
      <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-black font-mono border ${cfg.color}`}>
        {cfg.icon}
        <span>{display}</span>
      </div>
      <span className={`text-[9px] font-black uppercase tracking-wider ${urgency === 'critical' ? 'text-red-400 font-bold' : 'text-gray-400'}`}>
        {cfg.badge}
      </span>
    </div>
  );
};

// ============= MODAL XEM TRƯỚC PHIẾU IN NHIỆT KOT (KITCHEN ORDER TICKET) =============
const KOTPrintModal = ({ order, isOpen, onClose }) => {
  if (!isOpen || !order) return null;

  return (
    <div className="thermal-print-root fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl text-gray-900 font-mono text-xs animate-scale-up"
        onClick={e => e.stopPropagation()}
      >
        <div className="text-center border-b-2 border-dashed border-gray-400 pb-3 mb-3">
          <h3 className="font-black text-base">*** PHIẾU BẾP / BAR (KOT) ***</h3>
          <p className="text-[11px] text-gray-600 font-bold mt-1">🍴 VỊ NGON RESTAURANT</p>
          <div className="flex justify-between text-[11px] font-bold mt-2">
            <span>BÀN: {order.tableName.toUpperCase()}</span>
            <span>PHIẾU #{order.id}</span>
          </div>
          <div className="flex justify-between text-[10px] text-gray-500 mt-0.5">
            <span>Giờ gọi: {new Date(order.createdAt).toLocaleTimeString('vi-VN')}</span>
            <span>Khách: {order.customerName || 'Tại bàn'}</span>
          </div>
        </div>

        {/* Danh sách món ăn kèm ghi chú in đậm màu đỏ */}
        <div className="space-y-2 border-b-2 border-dashed border-gray-400 pb-3 mb-3">
          {order.items.map((it, idx) => {
            const isDrink = it.category === 'drinks' || it.category === 'dessert';
            return (
              <div key={idx} className="space-y-0.5">
                <div className="flex justify-between items-start font-bold text-sm">
                  <span>[ {it.quantity} ] {it.name}</span>
                  <span className="text-[10px] bg-gray-200 px-1 rounded">{isDrink ? 'BAR' : 'BẾP'}</span>
                </div>
                {it.size && <p className="text-[11px] text-gray-600 pl-4">Khẩu phần: {it.size}</p>}
                {it.toppings?.length > 0 && (
                  <p className="text-[10px] text-gray-500 pl-4">Topping: {it.toppings.map(t => t.name || t).join(', ')}</p>
                )}
                {/* Ghi chú in đậm màu đỏ */}
                {it.note && (
                  <p className="text-xs font-black text-red-600 pl-4 bg-red-50 p-1 rounded">
                    *** LƯU Ý: {it.note.toUpperCase()} ***
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="text-center text-[10px] text-gray-400 mb-4">
          Máy in nhiệt EPSON KOT 80mm · In lúc {new Date().toLocaleTimeString('vi-VN')}
        </div>

        <div className="no-print flex gap-2 font-sans">
          <button
            onClick={() => window.print()}
            className="flex-1 bg-gray-900 hover:bg-black text-white py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 btn-press"
          >
            <Printer className="w-4 h-4" /> In ra máy KOT
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-2.5 rounded-xl font-bold text-xs btn-press"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

// ============= MODAL BÁO HẾT MÓN (OUT OF STOCK / 86) =============
const OutOfStockModal = ({ isOpen, onClose, menuItems, onToggleSoldOut }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="bg-gray-900 border border-white/10 rounded-3xl p-6 max-w-lg w-full shadow-2xl text-white animate-scale-up"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-red-500/20 border border-red-500/40 flex items-center justify-center text-red-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base">BÁO HẾT MÓN TỨC THÌ (86 / SOLD-OUT)</h3>
              <p className="text-xs text-gray-400">Gạt công tắc để khóa món trên điện thoại khách hàng ngay lập tức</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-gray-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Danh sách món ăn */}
        <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
          {menuItems.map(item => {
            const isSoldOut = item.available === false;
            return (
              <div
                key={item.id}
                className={`p-3 rounded-2xl border transition-all flex items-center justify-between ${
                  isSoldOut
                    ? 'bg-red-950/30 border-red-500/40'
                    : 'bg-white/5 border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-3">
                  <img src={item.image} alt={item.name} className="w-12 h-12 rounded-xl object-cover" />
                  <div>
                    <h5 className="font-bold text-xs text-white">{item.name}</h5>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] text-gray-400 uppercase">{item.category}</span>
                      <span className="text-[10px] text-orange-400 font-bold">{item.price?.toLocaleString()}đ</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleSoldOut(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all btn-press flex items-center gap-1.5 ${
                    isSoldOut
                      ? 'bg-red-600 text-white shadow-lg shadow-red-600/30'
                      : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30'
                  }`}
                >
                  {isSoldOut ? (
                    <>
                      <ToggleLeft className="w-4 h-4" /> TẠM HẾT (Khóa món)
                    </>
                  ) : (
                    <>
                      <ToggleRight className="w-4 h-4" /> ĐANG BÁN (Còn hàng)
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 pt-3 border-t border-white/10 text-right">
          <button
            onClick={onClose}
            className="bg-white/10 hover:bg-white/20 text-white px-5 py-2.5 rounded-xl font-bold text-xs btn-press"
          >
            Đã xong
          </button>
        </div>
      </div>
    </div>
  );
};

// ============= THẺ PHIẾU GỌI MÓN (KDS TICKET CARD) =============
const KDSCard = ({ order, onStartCooking, onComplete, onMarkServed, onPrintKOT, onReturnItem, activeStation }) => {
  const { urgency } = useTimer(order.createdAt);
  const [returnItem, setReturnItem] = useState(null);
  const [returnReason, setReturnReason] = useState('');
  const [itemStatuses, setItemStatuses] = useState(
    order.items.reduce((acc, it, idx) => ({ ...acc, [idx]: it.status || 'pending' }), {})
  );

  // Phân loại món thuộc Bar hay Bếp
  const isItemForStation = (item) => {
    const isDrinkOrDessert = item.category === 'drinks' || item.category === 'dessert';
    if (activeStation === 'kitchen') return !isDrinkOrDessert;
    if (activeStation === 'bar') return isDrinkOrDessert;
    return true; // all
  };

  const displayedItems = order.items.filter(i => i.status !== 'cancelled' && isItemForStation(i));
  if (displayedItems.length === 0) return null;

  const toggleItemDone = (idx) => {
    setItemStatuses(prev => ({
      ...prev,
      [idx]: prev[idx] === 'ready' ? 'cooking' : 'ready'
    }));
  };

  const statusBadge = {
    pending: { bg: 'bg-amber-500/20 border-amber-500/40 text-amber-300', label: '⏳ Chờ xác nhận' },
    cooking: { bg: 'bg-orange-500/20 border-orange-500/40 text-orange-300', label: '🔥 Đang chế biến' },
    ready: { bg: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300', label: '✅ Sẵn sàng phục vụ' },
  };
  const badge = statusBadge[order.status] || statusBadge.pending;

  return (
    <div
      className={`rounded-3xl p-5 flex flex-col justify-between transition-all border-2 ${
        urgency === 'critical'
          ? 'bg-gradient-to-b from-red-950/60 to-gray-900 border-red-500 shadow-xl shadow-red-500/10'
          : order.status === 'ready'
          ? 'bg-gradient-to-b from-emerald-950/40 to-gray-900 border-emerald-500/60'
          : 'bg-gray-900/90 border-white/10 hover:border-white/20'
      }`}
    >
      {/* Header phiếu */}
      <div>
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black text-white tracking-tight">{order.tableName}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase border ${badge.bg}`}>
                {badge.label}
              </span>
            </div>
            <p className="text-[10px] text-gray-400 mt-0.5">
              Phiếu #{order.id} · Khách: {order.customerName || 'Khách tại bàn'}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <TimerDisplay createdAt={order.createdAt} />
            <button
              onClick={() => onPrintKOT(order)}
              className="text-[10px] text-gray-400 hover:text-white bg-white/5 hover:bg-white/15 px-2 py-0.5 rounded-lg flex items-center gap-1 transition-all"
              title="In phiếu KOT máy nhiệt"
            >
              <Printer className="w-3 h-3 text-orange-400" /> KOT
            </button>
          </div>
        </div>

        {/* Danh sách các món trong phiếu */}
        <div className="space-y-2.5 mb-4">
          {displayedItems.map((item, i) => {
            const isDone = itemStatuses[i] === 'ready' || order.status === 'ready';
            const isDrink = item.category === 'drinks' || item.category === 'dessert';

            return (
              <div
                key={item.id || i}
                onClick={() => toggleItemDone(i)}
                className={`rounded-2xl p-2.5 border transition-all cursor-pointer ${
                  isDone
                    ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                    : 'bg-white/5 border-white/5 hover:border-white/20'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-black text-sm ${isDone ? 'line-through text-gray-500' : 'text-white'}`}>
                        {item.quantity}× {item.name}
                      </span>
                      <span className={`text-[9px] px-1.5 py-0.2 rounded font-black uppercase ${
                        isDrink ? 'bg-purple-900/60 text-purple-300' : 'bg-amber-900/60 text-amber-300'
                      }`}>
                        {isDrink ? '🍹 Bar' : '🍳 Bếp'}
                      </span>
                    </div>

                    {item.size && <span className="text-[10px] text-gray-400 block mt-0.5">📏 {item.size}</span>}
                    {item.toppings?.length > 0 && (
                      <span className="text-[10px] text-gray-400 block">
                        ✨ {item.toppings.map(t => (typeof t === 'string' ? t : t.name)).join(', ')}
                      </span>
                    )}

                    {/* Ghi chú in đậm màu đỏ */}
                    {item.note && (
                      <div className="mt-1 flex items-start gap-1 bg-red-950/60 border border-red-500/50 rounded-lg px-2 py-1">
                        <AlertTriangle className="w-3 h-3 text-red-400 flex-shrink-0 mt-0.5" />
                        <span className="text-red-300 text-[11px] font-black">{item.note}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setReturnItem(item);
                        setReturnReason('');
                      }}
                      className="w-7 h-7 rounded-lg bg-red-500/10 text-red-300 hover:bg-red-500/20 flex items-center justify-center"
                      title="Ghi nhận hủy / trả món"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <div className={`w-5 h-5 rounded-lg border flex items-center justify-center ${
                      isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-gray-600'
                    }`}>
                      {isDone && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {returnItem && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (onReturnItem(order.id, returnItem.id, returnReason)) {
                setReturnItem(null);
                setReturnReason('');
              }
            }}
            className="mb-3 p-3 rounded-xl bg-red-950/40 border border-red-500/40 space-y-2"
          >
            <p className="text-xs font-bold text-red-200">Lý do trả / hủy: {returnItem.name}</p>
            <input
              required
              maxLength={240}
              value={returnReason}
              onChange={event => setReturnReason(event.target.value)}
              placeholder="Nhập lý do (bắt buộc)"
              className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/10 text-xs text-white placeholder:text-gray-400 outline-none focus:border-red-400"
            />
            <div className="flex gap-2">
              <button type="submit" className="flex-1 py-2 rounded-lg bg-red-600 text-white text-xs font-black">
                Ghi nhận & báo thu ngân
              </button>
              <button type="button" onClick={() => setReturnItem(null)} className="px-3 py-2 rounded-lg bg-white/10 text-xs font-bold">
                Đóng
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Thao tác một chạm (One-touch Action Buttons) */}
      <div className="pt-2 border-t border-white/10 flex gap-2">
        {order.status === 'pending' && (
          <button
            onClick={() => onStartCooking(order.id)}
            className="flex-1 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white py-3 rounded-2xl font-black text-xs transition-all btn-press shadow-lg shadow-orange-500/25 flex items-center justify-center gap-1.5"
          >
            <Flame className="w-4 h-4" /> Bắt đầu nấu
          </button>
        )}

        {order.status === 'cooking' && (
          <button
            onClick={() => onComplete(order.id)}
            className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white py-3 rounded-2xl font-black text-xs transition-all btn-press shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-1.5"
          >
            <CheckCircle className="w-4 h-4" /> Sẵn sàng · Báo phục vụ
          </button>
        )}

        {order.status === 'ready' && (
          <button
            onClick={() => onMarkServed(order.id)}
            className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3 rounded-2xl font-black text-xs transition-all btn-press shadow-lg shadow-blue-600/25 flex items-center justify-center gap-1.5"
          >
            <Utensils className="w-4 h-4" /> Đã bưng lên bàn ✓
          </button>
        )}
      </div>
    </div>
  );
};

// ============= MAIN KITCHEN DISPLAY SYSTEM =============
const KitchenDisplay = () => {
  const {
    kitchenOrders,
    kitchenHistory,
    startCooking,
    completeOrder,
    markServed,
    returnKitchenItem,
    menuItems,
    toggleSoldOut,
    autoPrintKOT,
    setAutoPrintKOT,
    addToast
  } = useRestaurant();

  // 1. Phân tách trạm: 'all' | 'kitchen' (Bếp món ăn) | 'bar' (Quầy nước)
  const [stationFilter, setStationFilter] = useState('all');
  const [showBatchSummary, setShowBatchSummary] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const audioContextRef = useRef(null);
  const knownOrderIdsRef = useRef(new Set(kitchenOrders.map(order => order.id)));

  // 2. Lọc theo trạng thái món: 'all' | 'pending' | 'cooking' | 'ready'
  const [statusFilter, setStatusFilter] = useState('all');

  // 3. Modal quản lý Out of Stock & Modal In phiếu KOT
  const [showOutOfStockModal, setShowOutOfStockModal] = useState(false);
  const [printingOrder, setPrintingOrder] = useState(null);

  const playStationAlert = useCallback((station) => {
    const context = audioContextRef.current;
    if (!soundEnabled || !context || context.state !== 'running') return;

    const notes = station === 'bar' ? [880, 660] : [520, 690];
    notes.forEach((frequency, index) => {
      const startAt = context.currentTime + index * 0.18;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, startAt);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.16, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.14);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + 0.15);
    });
  }, [soundEnabled]);

  useEffect(() => {
    const newOrders = kitchenOrders.filter(order => !knownOrderIdsRef.current.has(order.id));
    kitchenOrders.forEach(order => knownOrderIdsRef.current.add(order.id));
    newOrders.forEach(order => {
      const hasKitchenItems = order.items.some(item => item.category !== 'drinks' && item.category !== 'dessert');
      const hasBarItems = order.items.some(item => item.category === 'drinks' || item.category === 'dessert');
      if (hasKitchenItems && stationFilter !== 'bar') playStationAlert('kitchen');
      if (hasBarItems && stationFilter !== 'kitchen') playStationAlert('bar');
    });
  }, [kitchenOrders, stationFilter, playStationAlert]);

  useEffect(() => () => {
    if (audioContextRef.current) audioContextRef.current.close();
  }, []);

  const toggleOrderSound = async () => {
    if (soundEnabled) {
      setSoundEnabled(false);
      return;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      addToast('Trình duyệt này không hỗ trợ âm thanh thông báo.', 'error');
      return;
    }

    const context = audioContextRef.current || new AudioContextClass();
    try {
      await context.resume();
    } catch {
      addToast('Không bật được âm thanh. Hãy kiểm tra quyền âm thanh của trình duyệt.', 'error');
      return;
    }
    audioContextRef.current = context;
    setSoundEnabled(true);
    const frequency = stationFilter === 'bar' ? 880 : 520;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    gain.gain.setValueAtTime(0.12, context.currentTime);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.12);
  };

  // Sắp xếp thứ tự ưu tiên theo thời gian gọi (FIFO: First In First Out)
  const sortedOrders = [...kitchenOrders].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  // Lọc theo trạm và trạng thái
  const filteredOrders = sortedOrders.filter(o => {
    if (o.status === 'cancelled') return false;
    const matchStatus = statusFilter === 'all' || o.status === statusFilter;
    if (!matchStatus) return false;

    if (stationFilter === 'kitchen') {
      return o.items.some(i => i.category !== 'drinks' && i.category !== 'dessert');
    }
    if (stationFilter === 'bar') {
      return o.items.some(i => i.category === 'drinks' || i.category === 'dessert');
    }
    return true;
  });

  const counts = {
    all: kitchenOrders.filter(o => o.status !== 'cancelled').length,
    pending: kitchenOrders.filter(o => o.status === 'pending').length,
    cooking: kitchenOrders.filter(o => o.status === 'cooking').length,
    ready: kitchenOrders.filter(o => o.status === 'ready').length,
  };

  const groupedItems = filteredOrders.reduce((groups, order) => {
    order.items.filter(item => item.status !== 'cancelled' && (
      stationFilter === 'all' ||
      (stationFilter === 'kitchen' && item.category !== 'drinks' && item.category !== 'dessert') ||
      (stationFilter === 'bar' && (item.category === 'drinks' || item.category === 'dessert'))
    )).forEach(item => {
      const options = (item.toppings || []).map(t => typeof t === 'string' ? t : t.name).sort().join(',');
      const key = [item.name, item.size || '', options, item.note || ''].join('|');
      if (!groups[key]) groups[key] = { ...item, quantity: 0, orderRefs: [] };
      groups[key].quantity += item.quantity;
      groups[key].orderRefs.push(`${order.tableName} · #${order.id}`);
    });
    return groups;
  }, {});
  const prepHistory = kitchenHistory.map(entry =>
    (new Date(entry.completedAt).getTime() - new Date(entry.startedAt).getTime()) / 60000
  ).filter(minutes => Number.isFinite(minutes) && minutes >= 0);
  const averagePrepMinutes = prepHistory.length
    ? (prepHistory.reduce((sum, minutes) => sum + minutes, 0) / prepHistory.length).toFixed(1)
    : null;

  const handleToggleSoldOut = (id) => {
    toggleSoldOut(id);
    addToast('⚡ Đã cập nhật trạng thái món! Thực đơn trên điện thoại khách hàng tự động đồng bộ.', 'info');
  };

  const now = new Date();
  const timeStr = now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="min-h-screen pb-36 sm:pb-16 text-white" style={{ background: 'linear-gradient(135deg, #131317 0%, #1E1E24 100%)' }}>
      {/* ================= 1. KDS TOP BAR ================= */}
      <div className="border-b border-white/10 px-3 sm:px-6 py-3 sm:py-4 bg-black/30 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="bg-gradient-to-br from-orange-500 to-red-600 p-2 sm:p-3 rounded-2xl shadow-lg shadow-orange-500/20 flex-shrink-0">
              <ChefHat className="w-5 h-5 sm:w-7 sm:h-7 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-white font-black text-base sm:text-xl tracking-tight leading-tight">KDS BẾP & BAR</h1>
                <span className="text-[9px] sm:text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-black px-2 py-0.5 rounded-full uppercase">
                  FIFO Real-time
                </span>
              </div>
              <p className="text-gray-400 text-[11px] sm:text-xs">🍴 Điều phối chế biến thời gian thực</p>
            </div>
          </div>

          {/* Quick Actions Header: Tự động in KOT & Báo hết món */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={toggleOrderSound}
              className={`px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold border transition-all flex items-center gap-1.5 btn-press ${
                soundEnabled ? 'bg-emerald-600 text-white border-emerald-400' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
              }`}
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Âm thanh {soundEnabled ? 'BẬT' : 'TẮT'}
            </button>
            {/* Auto-print toggle */}
            <button
              onClick={() => {
                setAutoPrintKOT(!autoPrintKOT);
                addToast(autoPrintKOT ? 'Đã tắt tự động in phiếu KOT' : 'Đã bật tự động in phiếu KOT khi có đơn mới!', 'info');
              }}
              className={`px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold border transition-all flex items-center gap-1.5 btn-press ${
                autoPrintKOT
                  ? 'bg-blue-600 text-white border-blue-400 shadow-lg'
                  : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In KOT: <b>{autoPrintKOT ? 'BẬT' : 'TẮT'}</b></span>
            </button>

            {/* Nút báo hết món (86 / Out of Stock) */}
            <button
              onClick={() => setShowOutOfStockModal(true)}
              className="bg-red-600 hover:bg-red-700 text-white text-[11px] sm:text-xs font-black px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl shadow-lg shadow-red-600/30 btn-press flex items-center gap-1.5"
            >
              <ShieldAlert className="w-3.5 h-3.5" /> BÁO HẾT (86)
            </button>

            {/* Đồng hồ trạm */}
            <div className="bg-white/5 border border-white/10 px-2.5 py-1 sm:px-3.5 sm:py-2 rounded-xl text-center">
              <span className="font-mono font-black text-sm sm:text-lg text-orange-400">{timeStr}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ================= 2. PHÂN TÁCH TRẠM (BẾP vs QUẦY BAR) & STATUS FILTER ================= */}
      <div className="border-b border-white/5 px-3 sm:px-6 py-2.5 sm:py-3 bg-white/[0.02]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          {/* Trạm phân phối (Cuộn ngang trên điện thoại) */}
          <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-2xl border border-white/10 overflow-x-auto pb-0.5 max-w-full scrollbar-none">
            <button
              onClick={() => setStationFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all flex-shrink-0 ${
                stationFilter === 'all' ? 'bg-orange-500 text-white shadow-md' : 'text-gray-400 hover:text-white'
              }`}
            >
              Tất cả trạm
            </button>
            <button
              onClick={() => setStationFilter('kitchen')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap flex items-center gap-1.5 transition-all flex-shrink-0 ${
                stationFilter === 'kitchen' ? 'bg-amber-600 text-white shadow-md' : 'text-gray-400 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-orange-300" /> Bếp (Đồ ăn)
            </button>
            <button
              onClick={() => setStationFilter('bar')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap flex items-center gap-1.5 transition-all flex-shrink-0 ${
                stationFilter === 'bar' ? 'bg-purple-600 text-white shadow-md' : 'text-gray-400 hover:text-white'
              }`}
            >
              <Wine className="w-3.5 h-3.5 text-purple-300" /> Quầy Bar (Nước)
            </button>
          </div>

          {/* Status Tabs (Cuộn ngang trên điện thoại) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 max-w-full scrollbar-none">
            {[
              { id: 'all', label: `Tất cả (${counts.all})`, color: 'bg-white/20' },
              { id: 'pending', label: `⏳ Chờ (${counts.pending})`, color: 'bg-amber-600' },
              { id: 'cooking', label: `🔥 Nấu (${counts.cooking})`, color: 'bg-orange-600' },
              { id: 'ready', label: `✅ Lên món (${counts.ready})`, color: 'bg-emerald-600' },
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all btn-press flex-shrink-0 ${
                  statusFilter === f.id ? `${f.color} text-white shadow-md` : 'bg-white/5 text-gray-400 hover:bg-white/10'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ================= KITCHEN PRODUCTION PERFORMANCE BANNER ================= */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3">
        <div className="bg-gradient-to-r from-gray-900/95 via-black/80 to-gray-900/95 rounded-2xl p-3 sm:p-4 border border-white/10 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-3 relative overflow-hidden animate-fade-in">
          <div className="absolute -left-10 -bottom-10 w-32 h-32 bg-orange-500/10 rounded-full blur-2xl pointer-events-none" />
          
          <div className="flex items-center gap-3 z-10">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400 font-black animate-pulse-glow flex-shrink-0 text-lg">
              🍳
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-black text-xs sm:text-sm text-white tracking-wide">HÀNG ĐỢI ĐIỀU PHỐI (FIFO DISPATCH)</h3>
                <span className="flex items-center gap-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" /> AUTO FIFO
                </span>
              </div>
              <p className="text-gray-400 text-[11px] sm:text-xs mt-0.5">Món gọi trước chế biến trước · Tự động đổi màu cảnh báo đỏ khi quá 15 phút</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 z-10 text-xs">
            <div className="bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-xl text-center">
              <span className="text-[10px] text-gray-400 block leading-tight">⏱️ Chuẩn ra món</span>
              <span className="font-black text-xs text-emerald-400">{averagePrepMinutes ? `${averagePrepMinutes} phút` : 'Chưa có dữ liệu'}</span>
            </div>
            <div className="bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-xl text-center">
              <span className="text-[10px] text-gray-400 block leading-tight">📊 Mẫu đã hoàn thành</span>
              <span className="font-black text-xs text-orange-400">{prepHistory.length} phiếu</span>
            </div>
            <button
              onClick={() => setShowBatchSummary(value => !value)}
              className={`px-3 py-2 rounded-xl text-xs font-black border transition-all ${
                showBatchSummary ? 'bg-orange-500 text-white border-orange-400' : 'bg-white/5 border-white/10 text-gray-300'
              }`}
            >
              Gộp món
            </button>
            <button
              onClick={() => addToast('🛎️ Đã rung chuông báo tiếp thực! Nhân viên phục vụ sẽ đến nhận đồ ăn ngay.', 'success')}
              className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs px-3 py-2 rounded-xl shadow-lg shadow-emerald-600/30 btn-press flex items-center gap-1.5 transition-all"
            >
              <Bell className="w-3.5 h-3.5 animate-bounce" />
              <span>Rung Chuông Tiếp Thực</span>
            </button>
          </div>
        </div>
      </div>

      {/* ================= 3. FIFO TICKETS QUEUE GRID ================= */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
        {showBatchSummary && (
          <div className="mb-4 p-4 rounded-2xl bg-gray-900 border border-orange-500/30">
            <h3 className="font-black text-sm text-orange-300 mb-3">TỔNG HỢP MÓN CẦN LÀM · {Object.keys(groupedItems).length} loại</h3>
            {Object.keys(groupedItems).length === 0 ? (
              <p className="text-xs text-gray-400">Không có món trong bộ lọc hiện tại.</p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {Object.entries(groupedItems).map(([key, item]) => (
                  <div key={key} className="p-3 rounded-xl bg-white/5 border border-white/10">
                    <div className="flex justify-between gap-2">
                      <span className="font-bold text-sm">{item.name}</span>
                      <span className="font-black text-orange-300">×{item.quantity}</span>
                    </div>
                    {(item.size || item.toppings?.length > 0) && (
                      <p className="mt-1 text-[11px] text-gray-400">
                        {[item.size, ...(item.toppings || []).map(t => typeof t === 'string' ? t : t.name)].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {item.note && <p className="mt-1 text-[11px] text-amber-300">Ghi chú: {item.note}</p>}
                    <p className="mt-1 text-[10px] text-gray-500">{item.orderRefs.join(' · ')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {filteredOrders.length === 0 ? (
          <div className="text-center py-28">
            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/10">
              <ChefHat className="w-10 h-10 text-gray-500" />
            </div>
            <h3 className="text-white font-extrabold text-lg">Hiện không có phiếu gọi món nào cần xử lý</h3>
            <p className="text-gray-500 text-xs mt-1">Đơn đặt từ điện thoại khách hàng hoặc thu ngân sẽ tự động đẩy vào đây</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredOrders.map(order => (
              <KDSCard
                key={order.id}
                order={order}
                activeStation={stationFilter}
                onStartCooking={startCooking}
                onComplete={completeOrder}
                onMarkServed={markServed}
                onReturnItem={returnKitchenItem}
                onPrintKOT={(ord) => setPrintingOrder(ord)}
              />
            ))}
          </div>
        )}
      </div>

      {/* ================= MODALS ================= */}
      {/* 1. Modal Xem trước & In phiếu KOT */}
      <KOTPrintModal
        isOpen={!!printingOrder}
        order={printingOrder}
        onClose={() => setPrintingOrder(null)}
      />

      {/* 2. Modal Báo hết món tức thì (Out of stock 86) */}
      <OutOfStockModal
        isOpen={showOutOfStockModal}
        menuItems={menuItems}
        onClose={() => setShowOutOfStockModal(false)}
        onToggleSoldOut={handleToggleSoldOut}
      />
    </div>
  );
};

export default KitchenDisplay;

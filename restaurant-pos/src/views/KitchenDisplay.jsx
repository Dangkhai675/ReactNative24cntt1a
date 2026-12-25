import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChefHat, CheckCircle, Clock, Bell, Flame, AlertTriangle, Utensils,
  RefreshCw, Printer, Wine, Coffee, Filter, X, Check, ToggleLeft, ToggleRight,
  Sparkles, ShieldAlert, FileText, ArrowRight, Volume2, VolumeX, RotateCcw,
  Maximize, Minimize, Monitor
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { formatVietnamTime } from '../utils/restaurantSelectors';

// Hook đếm thời gian chờ thực tế và xác định mức độ khẩn cấp (FIFO Urgency)
const getTimer = (createdAt, now) => {
  const elapsed = Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 1000));
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const display = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const urgency = minutes >= 15 ? 'critical' : minutes >= 10 ? 'warning' : 'normal';

  return { display, urgency, minutes };
};

const TimerDisplay = ({ createdAt, now }) => {
  const { display, urgency } = getTimer(createdAt, now);
  const configs = {
    normal: {
      color: 'text-emerald-200 bg-emerald-950/60 border-emerald-500/40',
      badge: 'Đúng giờ',
      icon: <Clock className="w-3.5 h-3.5" />,
    },
    warning: {
      color: 'text-amber-300 bg-amber-950/70 border-amber-500/50',
      badge: 'Cảnh báo > 10p',
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
    },
    critical: {
      color: 'text-red-200 bg-red-950/90 border-red-500/80',
      badge: '🚨 TRỄ QUY ĐỊNH (>15p)',
      icon: <Flame className="w-4 h-4 text-red-400" />,
    },
  };

  const cfg = configs[urgency];

  return (
    <div className="flex flex-col items-end gap-1">
      <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-base sm:text-lg font-black font-mono border tabular-nums ${cfg.color}`}>
        {cfg.icon}
        <span>{display}</span>
      </div>
      <span className={`text-xs font-black uppercase tracking-wider ${urgency === 'critical' ? 'text-red-300 font-bold' : 'text-gray-300'}`}>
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
        className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl text-gray-900 font-mono text-xs animate-scale-up max-h-[calc(100dvh-32px)] overflow-y-auto"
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
            <span>Giờ gọi: {formatVietnamTime(order.createdAt)}</span>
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
          Máy in nhiệt EPSON KOT 80mm · In lúc {formatVietnamTime(new Date())}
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="bg-white border border-[var(--border)] rounded-2xl p-5 max-w-lg w-full shadow-2xl text-[var(--text)] animate-scale-up max-h-[calc(100dvh-32px)] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-700">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">Báo hết món tức thì</h3>
              <p className="text-sm text-[var(--text-muted)]">Tắt món để khách không thể đặt từ điện thoại.</p>
            </div>
          </div>
          <button onClick={onClose} className="w-11 h-11 rounded-xl bg-gray-100 flex items-center justify-center text-gray-700 hover:bg-gray-200" aria-label="Đóng">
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
                    ? 'bg-red-50 border-red-200'
                    : 'bg-white border-[var(--border)] hover:border-gray-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <img src={item.image} alt={item.name} className="w-12 h-12 rounded-xl object-cover" />
                  <div>
                    <h5 className="font-bold text-sm text-[var(--text)]">{item.name}</h5>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-[var(--text-muted)] uppercase">{item.category}</span>
                      <span className="text-sm text-[var(--brand)] font-bold">{item.price?.toLocaleString()}đ</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleSoldOut(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all btn-press flex items-center gap-1.5 ${
                    isSoldOut
                      ? 'bg-red-700 text-white'
                      : 'bg-green-50 text-green-800 border border-green-200 hover:bg-green-100'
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

        <div className="mt-4 pt-3 border-t border-[var(--border)] text-right">
          <button
            onClick={onClose}
            className="min-h-11 bg-gray-100 hover:bg-gray-200 text-[var(--text)] px-5 py-2.5 rounded-xl font-bold text-sm btn-press"
          >
            Đã xong
          </button>
        </div>
      </div>
    </div>
  );
};

// ============= THẺ PHIẾU GỌI MÓN (KDS TICKET CARD) =============
const KDSCard = ({ order, now, onStartCooking, onComplete, onMarkServed, onPrintKOT, onReturnItem, activeStation }) => {
  const { urgency } = getTimer(order.createdAt, now);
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
    pending: { bg: 'bg-amber-500/20 border-amber-500/40 text-amber-300', label: '⏳ Chờ chế biến' },
    cooking: { bg: 'bg-orange-500/20 border-orange-500/40 text-orange-300', label: '🔥 Đang chế biến' },
    ready: { bg: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300', label: '✅ Sẵn sàng phục vụ' },
  };
  const badge = statusBadge[order.status] || statusBadge.pending;

  return (
    <div
      className={`kds-ticket kds-ticket--${urgency} rounded-2xl p-5 flex flex-col justify-between transition-all border border-white/10`}
    >
      {/* Header phiếu */}
      <div>
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black text-white tracking-tight">{order.tableName}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase border ${badge.bg}`}>
                {badge.label}
              </span>
            </div>
            <p className="text-xs text-gray-300 mt-1">
              Phiếu #{order.id} · Khách: {order.customerName || 'Khách tại bàn'}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <TimerDisplay createdAt={order.createdAt} now={now} />
            <button
              onClick={() => onPrintKOT(order)}
              className="min-h-11 px-3 text-xs text-gray-200 hover:text-white bg-white/5 hover:bg-white/15 rounded-lg flex items-center gap-1 transition-all"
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
                    : 'bg-[#302B25] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-black text-lg ${isDone ? 'line-through text-gray-400' : 'text-white'}`}>
                        {item.quantity}× {item.name}
                      </span>
                      <span className={`text-[9px] px-1.5 py-0.2 rounded font-black uppercase ${
                        isDrink                         ? 'bg-purple-900 text-purple-100' : 'bg-amber-900 text-amber-100'
                      }`}>
                        {isDrink ? '🍹 Bar' : '🍳 Bếp'}
                      </span>
                    </div>

                    {item.size && <span className="text-sm text-gray-300 block mt-1">📏 {item.size}</span>}
                    {item.toppings?.length > 0 && (
                      <span className="text-sm text-gray-300 block">
                        ✨ {item.toppings.map(t => (typeof t === 'string' ? t : t.name)).join(', ')}
                      </span>
                    )}

                    {/* Ghi chú in đậm màu đỏ */}
                    {item.note && (
                      <div className="mt-2 flex items-start gap-2 bg-amber-100 border border-amber-300 rounded-lg px-3 py-2">
                        <AlertTriangle className="w-4 h-4 text-amber-900 flex-shrink-0 mt-0.5" />
                        <span className="text-amber-950 text-sm font-bold">{item.note}</span>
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
                      className="w-11 h-11 rounded-lg bg-red-950 text-red-100 hover:bg-red-900 flex items-center justify-center"
                      title="Ghi nhận hủy / trả món"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <div className={`w-6 h-6 rounded-lg border flex items-center justify-center ${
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
            className="mb-3 p-3 rounded-xl bg-red-950 border border-red-400 space-y-2"
          >
            <p className="text-sm font-bold text-red-100">Lý do trả / hủy: {returnItem.name}</p>
            <input
              required
              maxLength={240}
              value={returnReason}
              onChange={event => setReturnReason(event.target.value)}
              placeholder="Nhập lý do (bắt buộc)"
              className="w-full px-3 py-3 rounded-lg bg-white/10 border border-white/20 text-sm text-white placeholder:text-gray-300 outline-none focus:border-red-400"
            />
            <div className="flex gap-2">
              <button type="submit" className="flex-1 min-h-11 py-2 rounded-lg bg-red-700 text-white text-sm font-black">
                Ghi nhận & báo thu ngân
              </button>
              <button type="button" onClick={() => setReturnItem(null)} className="min-h-11 px-3 py-2 rounded-lg bg-white/10 text-sm font-bold">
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
            className="flex-1 min-h-14 bg-[var(--brand)] hover:bg-[#D84F08] text-[var(--text)] py-3 rounded-xl font-bold text-sm transition-all btn-press flex items-center justify-center gap-1.5"
          >
            <Flame className="w-4 h-4" /> Bắt đầu nấu
          </button>
        )}

        {order.status === 'cooking' && (
          <button
            onClick={() => onComplete(order.id)}
            className="flex-1 min-h-14 bg-[var(--brand)] hover:bg-[#D84F08] text-[var(--text)] py-3 rounded-xl font-bold text-sm transition-all btn-press flex items-center justify-center gap-1.5"
          >
            <CheckCircle className="w-4 h-4" /> Sẵn sàng · Báo phục vụ
          </button>
        )}

        {order.status === 'ready' && (
          <button
            onClick={() => onMarkServed(order.id)}
            className="flex-1 min-h-14 bg-[var(--brand)] hover:bg-[#D84F08] text-[var(--text)] py-3 rounded-xl font-bold text-sm transition-all btn-press flex items-center justify-center gap-1.5"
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
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [showBatchSummary, setShowBatchSummary] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const audioContextRef = useRef(null);
  const knownOrderIdsRef = useRef(new Set(kitchenOrders.map(order => order.id)));

  // 2. Lọc theo trạng thái món: 'all' | 'pending' | 'cooking' | 'ready'
  const [statusFilter, setStatusFilter] = useState('all');

  // 3. Modal quản lý Out of Stock & Modal In phiếu KOT
  const [showOutOfStockModal, setShowOutOfStockModal] = useState(false);
  const [printingOrder, setPrintingOrder] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef(null);

  useEffect(() => {
    let interval = null;
    const syncClock = () => {
      if (interval !== null) window.clearInterval(interval);
      interval = null;
      if (document.visibilityState === 'visible') {
        setClockNow(Date.now());
        interval = window.setInterval(() => setClockNow(Date.now()), 1000);
      }
    };

    syncClock();
    document.addEventListener('visibilitychange', syncClock);
    return () => {
      if (interval !== null) window.clearInterval(interval);
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, []);

  useEffect(() => {
    const updateFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);

  useEffect(() => () => {
    wakeLockRef.current?.release?.();
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      addToast('Không thể bật chế độ toàn màn hình trên thiết bị này.', 'error');
    }
  };

  const toggleWakeLock = async () => {
    if (wakeLockRef.current) {
      await wakeLockRef.current.release();
      wakeLockRef.current = null;
      setWakeLockActive(false);
      return;
    }
    if (!navigator.wakeLock?.request) {
      addToast('Trình duyệt không hỗ trợ giữ màn hình sáng. Hãy tắt tự động khóa màn hình trên thiết bị.', 'info');
      return;
    }
    try {
      wakeLockRef.current = await navigator.wakeLock.request('screen');
      wakeLockRef.current.addEventListener('release', () => {
        wakeLockRef.current = null;
        setWakeLockActive(false);
      });
      setWakeLockActive(true);
    } catch {
      addToast('Không thể giữ màn hình sáng. Kiểm tra quyền của trình duyệt.', 'error');
    }
  };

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
    if (o.status === 'cancelled' || o.status === 'awaiting_approval') return false;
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
    all: kitchenOrders.filter(o => o.status !== 'cancelled' && o.status !== 'awaiting_approval').length,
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
  const timeStr = formatVietnamTime(now);

  return (
    <div className="min-h-screen pb-36 sm:pb-16 text-white" style={{ background: '#1A1714' }}>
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
              className="min-h-11 bg-red-600 hover:bg-red-700 text-white text-[11px] sm:text-xs font-black px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl shadow-lg shadow-red-600/30 btn-press flex items-center gap-1.5"
            >
              <ShieldAlert className="w-3.5 h-3.5" /> BÁO HẾT (86)
            </button>

            <button type="button" onClick={toggleFullscreen} className="min-h-11 min-w-11 rounded-xl border border-white/10 bg-white/5 text-gray-200 flex items-center justify-center" aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}>
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>
            <button type="button" onClick={toggleWakeLock} className={`min-h-11 min-w-11 rounded-xl border flex items-center justify-center ${wakeLockActive ? 'border-emerald-500 bg-emerald-900/50 text-emerald-200' : 'border-white/10 bg-white/5 text-gray-200'}`} aria-label={wakeLockActive ? 'Tắt giữ màn hình sáng' : 'Giữ màn hình sáng'}>
              <Monitor className="h-4 w-4" />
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
            <div className="w-10 h-10 rounded-2xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400 font-black flex-shrink-0 text-lg">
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { id: 'pending', label: 'Chờ' },
              { id: 'cooking', label: 'Đang nấu' },
              { id: 'ready', label: 'Xong' },
            ].map(column => {
              const columnOrders = filteredOrders.filter(order => order.status === column.id);
              return (
                <section key={column.id} className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.025] p-3">
                  <h2 className="mb-3 flex items-center justify-between text-base font-black text-white">
                    <span>{column.label}</span>
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-sm tabular-nums">{columnOrders.length}</span>
                  </h2>
                  {columnOrders.length ? (
                    <div className="space-y-4">
                      {columnOrders.map(order => (
                        <KDSCard
                          key={order.id}
                          order={order}
                          now={clockNow}
                          activeStation={stationFilter}
                          onStartCooking={startCooking}
                          onComplete={completeOrder}
                          onMarkServed={markServed}
                          onReturnItem={returnKitchenItem}
                          onPrintKOT={ord => setPrintingOrder(ord)}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="py-8 text-center text-sm text-gray-400">Không có phiếu</p>
                  )}
                </section>
              );
            })}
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

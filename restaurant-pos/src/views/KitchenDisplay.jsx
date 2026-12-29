import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ChefHat, CheckCircle, Clock, Bell, Flame, AlertTriangle, Utensils,
  Printer, X, Check, ToggleLeft, ToggleRight, ShieldAlert, Volume2,
  VolumeX, RotateCcw, Maximize, Minimize, Monitor, WifiOff, Type,
  ThumbsUp, Package, Layers
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { formatVietnamTime } from '../utils/restaurantSelectors';
import {
  KITCHEN_STATIONS,
  STATION_MAP,
  resolveItemStation,
  detectAllergyOrSpecialNote,
} from '../utils/kitchenUtils';

const getTimer = (createdAt, now) => {
  const elapsed = Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 1000));
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const display = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const urgency = minutes >= 15 ? 'critical' : minutes >= 10 ? 'warning' : 'normal';
  return { display, urgency, minutes };
};

const TimerDisplay = ({ createdAt, now, largeText = false }) => {
  const { display, urgency } = getTimer(createdAt, now);
  const configs = {
    normal: { color: 'text-emerald-200 bg-emerald-950/60 border-emerald-500/40', badge: 'Đúng giờ', icon: <Clock className="w-3.5 h-3.5" /> },
    warning: { color: 'text-amber-300 bg-amber-950/70 border-amber-500/50', badge: 'Chờ >10p', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
    critical: { color: 'text-red-200 bg-red-950/90 border-red-500/80', badge: 'TRỄ >15p', icon: <Flame className="w-4 h-4 text-red-400" /> },
  };
  const cfg = configs[urgency];
  return (
    <div className="flex flex-col items-end gap-0.5">
      <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xl font-black font-mono border tabular-nums ${largeText ? 'text-xl' : 'text-sm sm:text-base'} ${cfg.color}`}>
        {cfg.icon}
        <span>{display}</span>
      </div>
      <span className={`text-[10px] font-black uppercase ${urgency === 'critical' ? 'text-red-300' : 'text-gray-400'}`}>{cfg.badge}</span>
    </div>
  );
};

// ============= MODAL XEM TRƯỚC PHIẾU IN NHIỆT KOT (K80) =============
const KOTPrintModal = ({ order, menuItems, isOpen, onClose }) => {
  if (!isOpen || !order) return null;
  return (
    <div className="thermal-print-root fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl text-gray-900 font-mono text-xs max-h-[calc(100dvh-32px)] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="thermal-receipt">
          <div className="text-center border-b-2 border-dashed border-gray-400 pb-3 mb-3">
            <h3 className="font-black text-base">*** PHIẾU BẾP / BAR (KOT) ***</h3>
            {order.urgent && <p className="font-black text-red-600 mt-1">*** ĐƠN GẤP — ƯU TIÊN ***</p>}
            <p className="text-[11px] text-gray-600 font-bold mt-1">🍴 VỊ NGON RESTAURANT</p>
            <div className="flex justify-between text-[11px] font-bold mt-2">
              <span>BÀN: {order.tableName.toUpperCase()}</span>
              <span>#{order.id}</span>
            </div>
            <div className="flex justify-between text-[10px] text-gray-500 mt-0.5">
              <span>Giờ gọi: {formatVietnamTime(order.createdAt)}</span>
              <span>Khách: {order.customerName || 'Tại bàn'}</span>
            </div>
          </div>

          <div className="space-y-2 border-b-2 border-dashed border-gray-400 pb-3 mb-3">
            {order.items.filter(i => i.status !== 'cancelled').map((it, idx) => {
              const st = STATION_MAP[resolveItemStation(it, menuItems)];
              return (
                <div key={idx} className="space-y-0.5">
                  <div className="flex justify-between items-start font-bold text-sm">
                    <span>[ {it.quantity} ] {it.name}</span>
                    <span className="text-[10px] bg-gray-200 px-1 rounded">{st?.label || 'BẾP'}</span>
                  </div>
                  {it.size && <p className="text-[11px] text-gray-600 pl-4">Size: {it.size}</p>}
                  {it.toppings?.length > 0 && (
                    <p className="text-[10px] text-gray-500 pl-4">Topping: {it.toppings.map(t => t.name || t).join(', ')}</p>
                  )}
                  {it.note && (
                    <p className="text-xs font-black text-red-700 pl-4 bg-amber-100 p-1 rounded">
                      ⚠ LƯU Ý: {it.note.toUpperCase()}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <div className="text-center text-[10px] text-gray-400 mb-4">
            KOT 80mm · In lúc {formatVietnamTime(new Date())}
          </div>
        </div>
        <div className="no-print flex gap-2 font-sans">
          <button onClick={() => window.print()} className="flex-1 bg-gray-900 hover:bg-black text-white py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5">
            <Printer className="w-4 h-4" /> In phiếu KOT
          </button>
          <button onClick={onClose} className="flex-1 bg-gray-200 text-gray-800 py-2.5 rounded-xl font-bold text-xs">Đóng</button>
        </div>
      </div>
    </div>
  );
};

// ============= MODAL BÁO HẾT MÓN & NGUYÊN LIỆU (86) =============
const OutOfStockModal = ({ isOpen, onClose, menuItems, ingredients, menuRecipes, onToggleSoldOut, onToggleIngredient }) => {
  const [tab, setTab] = useState('dishes'); // 'dishes' | 'ingredients'
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white border border-gray-200 rounded-2xl p-5 max-w-xl w-full shadow-2xl text-gray-900 max-h-[calc(100dvh-32px)] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b pb-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-700">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">Báo hết món & nguyên liệu (86)</h3>
              <p className="text-xs text-gray-500">Đồng bộ tức thì sang khách hàng & thu ngân POS.</p>
            </div>
          </div>
          <button onClick={onClose} className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center"><X className="w-4 h-4" /></button>
        </div>

        <div className="flex gap-2 mb-3">
          <button onClick={() => setTab('dishes')} className={`flex-1 py-2 rounded-xl text-xs font-black ${tab === 'dishes' ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-700'}`}>
            Món ăn ({menuItems.filter(m => m.available === false).length} đang hết)
          </button>
          <button onClick={() => setTab('ingredients')} className={`flex-1 py-2 rounded-xl text-xs font-black ${tab === 'ingredients' ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-700'}`}>
            <Package className="w-3.5 h-3.5 inline mr-1" />Nguyên liệu ({ingredients.filter(i => i.outOfStock).length} hết)
          </button>
        </div>

        <div className="space-y-2 overflow-y-auto flex-1 pr-1">
          {tab === 'dishes' ? (
            menuItems.map(item => {
              const isSoldOut = item.available === false;
              const st = STATION_MAP[resolveItemStation(item, menuItems)];
              return (
                <div key={item.id} className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${isSoldOut ? 'bg-red-50 border-red-200' : 'bg-white border-gray-200'}`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={item.image} alt={item.name} className="w-11 h-11 rounded-xl object-cover flex-shrink-0" />
                    <div className="min-w-0">
                      <h5 className="font-bold text-sm truncate">{item.name}</h5>
                      <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                        <span>{st?.icon} {st?.label}</span>
                        <span>·</span>
                        <span className="font-bold text-orange-600">{item.price?.toLocaleString()}đ</span>
                        {item.lockedByIngredientIds?.length > 0 && (
                          <span className="text-red-700 font-bold">(Khóa do hết NL)</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleSoldOut(item.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 flex-shrink-0 ${
                      isSoldOut ? 'bg-red-700 text-white' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    }`}
                  >
                    {isSoldOut ? <><ToggleLeft className="w-4 h-4" /> Mở bán lại</> : <><ToggleRight className="w-4 h-4" /> Báo hết</>}
                  </button>
                </div>
              );
            })
          ) : (
            ingredients.map(ing => {
              const linkedDishes = menuItems.filter(m => (menuRecipes[m.id] || []).some(r => r.ingredientId === ing.id));
              return (
                <div key={ing.id} className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${ing.outOfStock ? 'bg-red-50 border-red-200' : 'bg-white border-gray-200'}`}>
                  <div className="min-w-0">
                    <p className="font-bold text-sm">{ing.name} <span className="text-xs text-gray-500">({ing.stock} {ing.unit})</span></p>
                    <p className="text-[11px] text-gray-600 truncate">
                      Liên kết {linkedDishes.length} món: {linkedDishes.map(m => m.name).join(', ') || 'Chưa gắn định mức'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleIngredient(ing.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black flex-shrink-0 ${
                      ing.outOfStock ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
                    }`}
                  >
                    {ing.outOfStock ? 'Mở bán lại' : 'Báo hết NL'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

// ============= THẺ PHIẾU GỌI MÓN (KDS TICKET CARD) =============
const KDSCard = ({
  order, now, menuItems, largeText, activeStation, isVip,
  onAccept, onStartCooking, onComplete, onMarkServed, onPrintKOT,
  onReturnItem, onToggleItemStatus, onToggleUrgent,
}) => {
  const { urgency } = getTimer(order.createdAt, now);
  const [returnItem, setReturnItem] = useState(null);
  const [returnReason, setReturnReason] = useState('');

  const displayedItems = order.items.filter(i => {
    if (i.status === 'cancelled') return false;
    if (activeStation === 'all') return true;
    return resolveItemStation(i, menuItems) === activeStation;
  });
  if (displayedItems.length === 0) return null;

  const statusBadge = {
    pending: { bg: 'bg-amber-500/20 border-amber-500/40 text-amber-300', label: 'Mới' },
    accepted: { bg: 'bg-sky-500/20 border-sky-500/40 text-sky-300', label: 'Đã nhận làm' },
    cooking: { bg: 'bg-orange-500/20 border-orange-500/40 text-orange-300', label: 'Đang làm' },
    ready: { bg: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300', label: 'Xong · Chờ bưng' },
  };
  const badge = statusBadge[order.status] || statusBadge.pending;

  return (
    <div className={`kds-ticket rounded-2xl p-4 flex flex-col justify-between transition-all border ${
      order.urgent ? 'border-red-500 ring-2 ring-red-500/40 bg-[#2A1B18]' : urgency === 'critical' ? 'border-red-500/60 bg-[#241B18]' : 'border-white/10 bg-[#221E1A]'
    }`}>
      <div>
        <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5 mb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`${largeText ? 'text-2xl' : 'text-lg sm:text-xl'} font-black text-white`}>{order.tableName}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase border ${badge.bg}`}>{badge.label}</span>
              {order.urgent && <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-600 text-white font-black">GẤP</span>}
              {isVip && <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400 text-black font-black">👑 VIP</span>}
              {String(order.orderNote || '').includes('Đặt trước') && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-600 text-white font-black">Đặt trước</span>
              )}
            </div>
            <p className="text-[11px] text-gray-300 mt-0.5">
              #{order.id} · {order.customerName || 'Khách tại bàn'}
              {order.orderMode && order.orderMode !== 'dinein' && ` · ${order.orderMode}`}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <TimerDisplay createdAt={order.createdAt} now={now} largeText={largeText} />
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => onToggleUrgent(order.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-black ${order.urgent ? 'bg-red-600 text-white' : 'bg-white/5 text-gray-300 hover:bg-white/15'}`}
                title="Ưu tiên đơn gấp"
              >
                <Flame className="w-3 h-3 inline" /> Gấp
              </button>
              <button
                type="button"
                onClick={() => onPrintKOT(order)}
                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 text-[10px] font-bold text-gray-200 flex items-center gap-1"
              >
                <Printer className="w-3 h-3 text-orange-400" /> KOT
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-2 mb-3">
          {displayedItems.map((item, idx) => {
            const st = STATION_MAP[resolveItemStation(item, menuItems)];
            const isDone = item.status === 'ready' || item.status === 'served' || order.status === 'ready';
            const isAllergy = detectAllergyOrSpecialNote(item);
            return (
              <div
                key={item.id || idx}
                onClick={() => onToggleItemStatus(order, item)}
                className={`rounded-xl p-2.5 border cursor-pointer transition-all ${
                  isDone ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200' : 'bg-[#302B25] border-white/10 hover:border-white/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`font-black ${largeText ? 'text-xl' : 'text-base'} ${isDone ? 'line-through text-gray-400' : 'text-white'}`}>
                        {item.quantity}× {item.name}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 text-gray-200 font-bold uppercase">
                        {st?.icon} {st?.label}
                      </span>
                    </div>
                    {item.size && <span className="text-xs text-gray-300 block mt-0.5">📏 {item.size}</span>}
                    {item.toppings?.length > 0 && (
                      <span className="text-xs text-gray-300 block">
                        ✨ {item.toppings.map(t => (typeof t === 'string' ? t : t.name)).join(', ')}
                      </span>
                    )}
                    {item.note && (
                      <div className={`mt-1.5 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 border ${
                        isAllergy ? 'bg-amber-100 border-amber-400 text-amber-950' : 'bg-yellow-50 border-yellow-300 text-yellow-950'
                      }`}>
                        <AlertTriangle className="w-4 h-4 text-amber-800 flex-shrink-0 mt-0.5" />
                        <span className={`${largeText ? 'text-base' : 'text-xs'} font-bold`}>
                          {isAllergy ? 'CẢNH BÁO DỊ ỨNG / KIÊNG: ' : ''}{item.note}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        setReturnItem(item);
                        setReturnReason('');
                      }}
                      className="w-9 h-9 rounded-lg bg-red-950 text-red-100 hover:bg-red-900 flex items-center justify-center"
                      title="Ghi nhận hủy / trả món"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <div className={`w-6 h-6 rounded-lg border flex items-center justify-center ${
                      isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-gray-500'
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
            onSubmit={e => {
              e.preventDefault();
              if (onReturnItem(order.id, returnItem.id, returnReason)) {
                setReturnItem(null);
                setReturnReason('');
              }
            }}
            className="mb-3 p-3 rounded-xl bg-red-950 border border-red-400 space-y-2 text-xs"
          >
            <p className="font-bold text-red-100">Lý do trả/hủy: {returnItem.name}</p>
            <input required value={returnReason} onChange={e => setReturnReason(e.target.value)} placeholder="Nhập lý do..." className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-white" />
            <div className="flex gap-2">
              <button type="submit" className="flex-1 py-2 rounded-lg bg-red-700 text-white font-black">Xác nhận</button>
              <button type="button" onClick={() => setReturnItem(null)} className="px-3 py-2 rounded-lg bg-white/10 font-bold">Đóng</button>
            </div>
          </form>
        )}
      </div>

      <div className="pt-2 border-t border-white/10 flex gap-2">
        {order.status === 'pending' && (
          <>
            <button onClick={() => onAccept(order.id)} className="flex-1 min-h-12 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-black text-xs flex items-center justify-center gap-1">
              <ThumbsUp className="w-4 h-4" /> Nhận làm
            </button>
            <button onClick={() => onStartCooking(order.id)} className="flex-1 min-h-12 bg-[var(--brand)] hover:bg-[#D84F08] text-[#1F1B16] rounded-xl font-black text-xs flex items-center justify-center gap-1">
              <Flame className="w-4 h-4" /> Nấu ngay
            </button>
          </>
        )}
        {order.status === 'accepted' && (
          <button onClick={() => onStartCooking(order.id)} className="flex-1 min-h-12 bg-[var(--brand)] hover:bg-[#D84F08] text-[#1F1B16] rounded-xl font-black text-xs flex items-center justify-center gap-1">
            <Flame className="w-4 h-4" /> Bắt đầu làm
          </button>
        )}
        {order.status === 'cooking' && (
          <button onClick={() => onComplete(order.id)} className="flex-1 min-h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs flex items-center justify-center gap-1">
            <CheckCircle className="w-4 h-4" /> Xong · Báo phục vụ
          </button>
        )}
        {order.status === 'ready' && (
          <button onClick={() => onMarkServed(order.id)} className="flex-1 min-h-12 bg-emerald-500 hover:bg-emerald-600 text-black rounded-xl font-black text-xs flex items-center justify-center gap-1">
            <Utensils className="w-4 h-4" /> Đã bưng lên bàn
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
    kitchenChangeSlips,
    acknowledgeKitchenChangeSlip,
    acceptOrder,
    startCooking,
    completeOrder,
    markServed,
    returnKitchenItem,
    updateOrderItemStatus,
    toggleOrderUrgent,
    updateBatchItemsStatus,
    restoreKitchenOrderSnapshot,
    menuItems,
    ingredients,
    menuRecipes,
    toggleSoldOut,
    toggleIngredientOutOfStock,
    bookings,
    customerProfiles,
    autoPrintKOT,
    setAutoPrintKOT,
    addToast,
  } = useRestaurant();

  const [stationFilter, setStationFilter] = useState('all');
  const [viewMode, setViewMode] = useState('board'); // 'board' | 'runner'
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [showBatchSummary, setShowBatchSummary] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [undoState, setUndoState] = useState(null); // { snapshot, label }
  const undoTimerRef = useRef(null);
  const audioContextRef = useRef(null);
  const knownOrderIdsRef = useRef(new Set(kitchenOrders.map(o => o.id)));
  const knownSlipIdsRef = useRef(new Set((kitchenChangeSlips || []).map(s => s.id)));
  const [showOutOfStockModal, setShowOutOfStockModal] = useState(false);
  const [printingOrder, setPrintingOrder] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef(null);

  // Single shared interval for all kitchen timers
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

  // Online / Offline banner
  useEffect(() => {
    const onOnline = () => { setIsOnline(true); addToast('✅ Đã kết nối lại mạng!', 'success'); };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [addToast]);

  useEffect(() => {
    const updateFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);

  useEffect(() => () => {
    wakeLockRef.current?.release?.();
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
  }, []);

  const playTone = useCallback((freqs = [520, 690], type = 'sine') => {
    const context = audioContextRef.current;
    if (!soundEnabled || !context || context.state !== 'running') return;
    freqs.forEach((freq, idx) => {
      const startAt = context.currentTime + idx * 0.16;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.16, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.13);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.14);
    });
  }, [soundEnabled]);

  // New order chime
  useEffect(() => {
    const newOrders = kitchenOrders.filter(o => !knownOrderIdsRef.current.has(o.id));
    kitchenOrders.forEach(o => knownOrderIdsRef.current.add(o.id));
    if (newOrders.length > 0) {
      playTone(stationFilter === 'bar' ? [880, 660] : [520, 690], 'sine');
    }
  }, [kitchenOrders, stationFilter, playTone]);

  // Distinct alert tone for cancelled / modified slips
  useEffect(() => {
    const newSlips = (kitchenChangeSlips || []).filter(s => !knownSlipIdsRef.current.has(s.id));
    (kitchenChangeSlips || []).forEach(s => knownSlipIdsRef.current.add(s.id));
    if (newSlips.length > 0) {
      playTone([340, 260, 340], 'sawtooth');
    }
  }, [kitchenChangeSlips, playTone]);

  const toggleOrderSound = async () => {
    if (soundEnabled) { setSoundEnabled(false); return; }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return addToast('Trình duyệt không hỗ trợ âm thanh.', 'error');
    const ctx = audioContextRef.current || new AudioCtx();
    try { await ctx.resume(); } catch { return addToast('Không bật được âm thanh.', 'error'); }
    audioContextRef.current = ctx;
    setSoundEnabled(true);
    playTone([600], 'sine');
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { addToast('Không thể bật toàn màn hình.', 'error'); }
  };

  const toggleWakeLock = async () => {
    if (wakeLockRef.current) {
      await wakeLockRef.current.release();
      wakeLockRef.current = null;
      setWakeLockActive(false);
      return;
    }
    if (!navigator.wakeLock?.request) return addToast('Trình duyệt không hỗ trợ Wake Lock.', 'info');
    try {
      wakeLockRef.current = await navigator.wakeLock.request('screen');
      wakeLockRef.current.addEventListener('release', () => { wakeLockRef.current = null; setWakeLockActive(false); });
      setWakeLockActive(true);
    } catch { addToast('Không bật được giữ sáng màn hình.', 'error'); }
  };

  const recordUndoAction = (orderId, label, actionFn) => {
    const snap = kitchenOrders.find(o => o.id === orderId);
    actionFn();
    if (snap) {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      setUndoState({ snapshot: JSON.parse(JSON.stringify(snap)), label });
      undoTimerRef.current = window.setTimeout(() => setUndoState(null), 5000);
    }
  };

  const vipPhones = useMemo(
    () => new Set((customerProfiles || []).filter(p => p.vip).map(p => p.phone)),
    [customerProfiles]
  );

  const isOrderVip = useCallback((order) => {
    if (!order.tableId) return false;
    const bk = (bookings || []).find(b => b.status === 'checked_in' && (b.tableIds || [b.tableId]).map(Number).includes(Number(order.tableId)));
    return Boolean(bk && vipPhones.has(bk.phone));
  }, [bookings, vipPhones]);

  // Priority sort: Urgent -> VIP / Pre-order -> Oldest FIFO
  const filteredOrders = useMemo(() => (
    kitchenOrders
      .filter(o => {
        if (o.status === 'cancelled' || o.status === 'awaiting_approval') return false;
        if (stationFilter === 'all') return true;
        return o.items.some(i => i.status !== 'cancelled' && resolveItemStation(i, menuItems) === stationFilter);
      })
      .sort((a, b) => {
        if (Boolean(a.urgent) !== Boolean(b.urgent)) return a.urgent ? -1 : 1;
        const vipA = isOrderVip(a);
        const vipB = isOrderVip(b);
        if (vipA !== vipB) return vipA ? -1 : 1;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      })
  ), [kitchenOrders, stationFilter, menuItems, isOrderVip]);

  // Grouped batch items across tables
  const groupedItems = useMemo(() => {
    const groups = {};
    filteredOrders.filter(o => o.status !== 'ready').forEach(order => {
      order.items.filter(item => (
        item.status !== 'cancelled'
        && item.status !== 'ready'
        && item.status !== 'served'
        && (stationFilter === 'all' || resolveItemStation(item, menuItems) === stationFilter)
      )).forEach(item => {
        const key = `${item.name}|${item.size || ''}|${item.note || ''}`;
        if (!groups[key]) {
          groups[key] = { key, name: item.name, size: item.size || '', note: item.note || '', quantity: 0, orderRefs: [], matchName: item.name };
        }
        groups[key].quantity += Number(item.quantity || 1);
        groups[key].orderRefs.push(`${order.tableName} (#${order.id})`);
      });
    });
    return Object.values(groups).sort((a, b) => b.quantity - a.quantity);
  }, [filteredOrders, stationFilter, menuItems]);

  const unackSlips = (kitchenChangeSlips || []).filter(s => !s.acknowledged);
  const readyForRunner = filteredOrders.filter(o => o.status === 'ready');

  const averagePrepMinutes = useMemo(() => {
    const samples = kitchenHistory
      .map(e => (new Date(e.completedAt).getTime() - new Date(e.startedAt).getTime()) / 60000)
      .filter(v => Number.isFinite(v) && v >= 0);
    return samples.length ? (samples.reduce((s, v) => s + v, 0) / samples.length).toFixed(1) : null;
  }, [kitchenHistory]);

  return (
    <div className={`min-h-screen pb-32 text-white ${largeText ? 'text-lg' : ''}`} style={{ background: '#1A1714' }}>
      {/* Offline Banner */}
      {!isOnline && (
        <div className="bg-red-700 text-white px-4 py-2 text-xs font-black flex items-center justify-center gap-2">
          <WifiOff className="w-4 h-4" /> MẤT KẾT NỐI MẠNG — Hệ thống sẽ tự động kết nối lại khi có mạng!
        </div>
      )}

      {/* Undo 5s Toast */}
      {undoState && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-gray-900 border border-orange-400 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-4 text-xs font-bold">
          <span>Đã chuyển trạng thái: {undoState.label}</span>
          <button
            type="button"
            onClick={() => {
              restoreKitchenOrderSnapshot(undoState.snapshot);
              setUndoState(null);
            }}
            className="bg-orange-500 text-black px-3 py-1.5 rounded-xl font-black"
          >
            Hoàn tác (5s)
          </button>
        </div>
      )}

      {/* Top Bar */}
      <div className="border-b border-white/10 px-3 sm:px-6 py-3 bg-black/40 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="bg-gradient-to-br from-orange-500 to-red-600 p-2.5 rounded-2xl">
              <ChefHat className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-black text-lg sm:text-xl tracking-tight">KDS BẾP & BAR</h1>
              <p className="text-gray-400 text-xs">TB chế biến: <b className="text-emerald-400">{averagePrepMinutes ? `${averagePrepMinutes} phút` : 'Chưa có'}</b></p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={() => setViewMode(m => (m === 'board' ? 'runner' : 'board'))} className={`px-3 py-2 rounded-xl text-xs font-black border ${viewMode === 'runner' ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-white/5 border-white/10 text-gray-200'}`}>
              <Utensils className="w-3.5 h-3.5 inline mr-1" />
              {viewMode === 'runner' ? 'Về bảng KDS' : `Lên món (${readyForRunner.length})`}
            </button>
            <button onClick={() => setShowBatchSummary(v => !v)} className={`px-3 py-2 rounded-xl text-xs font-black border ${showBatchSummary ? 'bg-orange-500 text-black border-orange-400' : 'bg-white/5 border-white/10 text-gray-200'}`}>
              <Layers className="w-3.5 h-3.5 inline mr-1" /> Gộp món ({groupedItems.length})
            </button>
            <button onClick={toggleOrderSound} className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1 ${soundEnabled ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-white/5 border-white/10 text-gray-300'}`}>
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {soundEnabled ? 'Âm BẬT' : 'Bật âm'}
            </button>
            <button onClick={() => setAutoPrintKOT(!autoPrintKOT)} className={`px-2.5 py-2 rounded-xl text-xs font-bold border ${autoPrintKOT ? 'bg-blue-600 border-blue-400 text-white' : 'bg-white/5 border-white/10 text-gray-300'}`}>
              <Printer className="w-3.5 h-3.5 inline mr-1" /> KOT {autoPrintKOT ? 'ON' : 'OFF'}
            </button>
            <button onClick={() => setShowOutOfStockModal(true)} className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black">
              <ShieldAlert className="w-3.5 h-3.5 inline mr-1" /> BÁO HẾT (86)
            </button>
            <button onClick={() => setLargeText(v => !v)} className={`p-2 rounded-xl border ${largeText ? 'bg-amber-500 text-black border-amber-400' : 'bg-white/5 border-white/10 text-gray-200'}`} title="Chế độ chữ lớn">
              <Type className="w-4 h-4" />
            </button>
            <button onClick={toggleFullscreen} className="p-2 rounded-xl border border-white/10 bg-white/5 text-gray-200" title="Toàn màn hình">
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
            <button onClick={toggleWakeLock} className={`p-2 rounded-xl border ${wakeLockActive ? 'bg-emerald-900 border-emerald-500 text-emerald-200' : 'border-white/10 bg-white/5 text-gray-200'}`} title="Giữ sáng màn hình">
              <Monitor className="w-4 h-4" />
            </button>
            <span className="font-mono font-black text-orange-400 text-sm px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
              {formatVietnamTime(new Date(clockNow))}
            </span>
          </div>
        </div>
      </div>

      {/* Separate Change / Cancel Slips Banner */}
      {unackSlips.length > 0 && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 space-y-2">
          {unackSlips.slice(0, 4).map(slip => (
            <div key={slip.id} className="bg-red-950 border-2 border-red-500 rounded-2xl p-3 flex items-center justify-between gap-3 text-xs animate-pulse-ring">
              <div>
                <p className="font-black text-red-200 uppercase">
                  🚨 PHIẾU BÁO {slip.changeType === 'cancel' ? 'HỦY MÓN' : slip.changeType === 'urgent' ? 'ĐƠN GẤP' : slip.changeType === 'resend' ? 'GỬI LẠI BẾP' : 'THAY ĐỔI MÓN'} · {slip.tableName}
                </p>
                <p className="text-white font-bold mt-0.5">{slip.itemName} — {slip.detail} {slip.reason ? `(Lý do: ${slip.reason})` : ''}</p>
              </div>
              <button onClick={() => acknowledgeKitchenChangeSlip(slip.id)} className="px-3 py-2 rounded-xl bg-white text-red-900 font-black flex-shrink-0">
                Đã xem
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Station Tabs */}
      <div className="border-b border-white/5 px-3 sm:px-6 py-2.5 bg-white/[0.02]">
        <div className="max-w-7xl mx-auto flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {KITCHEN_STATIONS.map(st => (
            <button
              key={st.id}
              onClick={() => setStationFilter(st.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap flex-shrink-0 transition-all ${
                stationFilter === st.id ? `${st.color} text-white shadow-md` : 'bg-white/5 text-gray-400 hover:text-white'
              }`}
            >
              {st.icon} {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 space-y-4">
        {/* Batch Summary with Group Actions */}
        {showBatchSummary && (
          <div className="p-4 rounded-2xl bg-gray-900 border border-orange-500/40 space-y-3">
            <h3 className="font-black text-sm text-orange-300">GỘP MÓN GIỐNG NHAU ({groupedItems.length} nhóm)</h3>
            {groupedItems.length === 0 ? (
              <p className="text-xs text-gray-400">Không có món chờ gộp trong trạm hiện tại.</p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {groupedItems.map(g => (
                  <div key={g.key} className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="font-black text-sm text-white">{g.quantity} × {g.name}</span>
                    </div>
                    {(g.size || g.note) && <p className="text-amber-300 text-[11px]">{[g.size, g.note].filter(Boolean).join(' · ')}</p>}
                    <p className="text-gray-400 text-[10px]">{g.orderRefs.join(' · ')}</p>
                    <div className="flex gap-1.5 pt-1">
                      <button
                        onClick={() => updateBatchItemsStatus(it => it.name === g.matchName && (it.size || '') === g.size && (it.note || '') === g.note, 'cooking')}
                        className="flex-1 py-1.5 rounded-lg bg-orange-600 text-white font-bold"
                      >
                        Nấu cả nhóm
                      </button>
                      <button
                        onClick={() => updateBatchItemsStatus(it => it.name === g.matchName && (it.size || '') === g.size && (it.note || '') === g.note, 'ready')}
                        className="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                      >
                        Xong cả nhóm
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Runner / Expo View ("Lên món") */}
        {viewMode === 'runner' ? (
          <div className="space-y-3">
            <h2 className="text-lg font-black text-emerald-300 flex items-center gap-2">
              <Bell className="w-5 h-5" /> Màn hình Lên món (Phục vụ) · {readyForRunner.length} phiếu sẵn sàng
            </h2>
            {readyForRunner.length === 0 ? (
              <p className="text-center text-gray-400 py-16 text-sm">Chưa có món nào hoàn tất chờ bưng.</p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {readyForRunner.map(ord => (
                  <div key={ord.id} className="rounded-2xl bg-emerald-950/50 border-2 border-emerald-500 p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xl font-black text-white">{ord.tableName}</p>
                        <p className="text-xs text-emerald-200">#{ord.id} · {ord.customerName || 'Khách tại bàn'}</p>
                      </div>
                      <TimerDisplay createdAt={ord.completedAt || ord.createdAt} now={clockNow} largeText={largeText} />
                    </div>
                    <ul className="space-y-1 text-sm">
                      {ord.items.filter(i => i.status !== 'cancelled').map((it, idx) => (
                        <li key={idx} className="font-bold text-white flex justify-between">
                          <span>{it.quantity}× {it.name}</span>
                          <span className="text-xs text-emerald-300">{STATION_MAP[resolveItemStation(it, menuItems)]?.label}</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      onClick={() => recordUndoAction(ord.id, `Đã bưng ${ord.tableName}`, () => markServed(ord.id))}
                      className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-black font-black text-sm"
                    >
                      ✓ Đã bưng lên bàn
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* 4-column KDS board: Mới -> Nhận làm -> Đang làm -> Xong */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {[
              { id: 'pending', label: 'Mới' },
              { id: 'accepted', label: 'Nhận làm' },
              { id: 'cooking', label: 'Đang làm' },
              { id: 'ready', label: 'Xong / Chờ bưng' },
            ].map(col => {
              const colOrders = filteredOrders.filter(o => o.status === col.id);
              return (
                <section key={col.id} className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.025] p-3">
                  <h2 className="mb-3 flex items-center justify-between text-sm font-black text-white">
                    <span>{col.label}</span>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs tabular-nums">{colOrders.length}</span>
                  </h2>
                  {colOrders.length ? (
                    <div className="space-y-3">
                      {colOrders.map(order => (
                        <KDSCard
                          key={order.id}
                          order={order}
                          now={clockNow}
                          menuItems={menuItems}
                          largeText={largeText}
                          activeStation={stationFilter}
                          isVip={isOrderVip(order)}
                          onAccept={id => recordUndoAction(id, `Nhận làm ${id}`, () => acceptOrder(id))}
                          onStartCooking={id => recordUndoAction(id, `Đang làm ${id}`, () => startCooking(id))}
                          onComplete={id => recordUndoAction(id, `Xong ${id}`, () => completeOrder(id))}
                          onMarkServed={id => recordUndoAction(id, `Đã bưng ${id}`, () => markServed(id))}
                          onToggleUrgent={toggleOrderUrgent}
                          onReturnItem={returnKitchenItem}
                          onToggleItemStatus={(ord, it) => {
                            const next = it.status === 'ready' ? 'cooking' : 'ready';
                            updateOrderItemStatus(ord.id, it.id, next);
                          }}
                          onPrintKOT={ord => setPrintingOrder(ord)}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="py-8 text-center text-xs text-gray-500">Không có phiếu</p>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      <KOTPrintModal isOpen={Boolean(printingOrder)} order={printingOrder} menuItems={menuItems} onClose={() => setPrintingOrder(null)} />
      <OutOfStockModal
        isOpen={showOutOfStockModal}
        menuItems={menuItems}
        ingredients={ingredients}
        menuRecipes={menuRecipes}
        onClose={() => setShowOutOfStockModal(false)}
        onToggleSoldOut={id => {
          toggleSoldOut(id);
          addToast('⚡ Đã cập nhật trạng thái món & đồng bộ!', 'info');
        }}
        onToggleIngredient={toggleIngredientOutOfStock}
      />
    </div>
  );
};

export default KitchenDisplay;

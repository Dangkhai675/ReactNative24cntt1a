import React, { useEffect, useState } from 'react';
import {
  X, Tag, LayoutGrid, Package, Users, ShieldCheck, MessageSquareHeart,
  Plus, Edit3, Trash2, KeyRound, Clock, GripVertical, Send, ArrowUp, ArrowDown,
  AlertTriangle, CheckCircle, Lock
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { MENU_CATEGORIES, formatPrice } from '../../data/mockData';
import Modal, { useModalPresence } from '../ui/Modal';

const OperationsHubModal = ({ isOpen, onClose, isManager, initialTab = 'promotions' }) => {
  const isPresent = useModalPresence(isOpen);
  const {
    promotions, addPromotion, togglePromotion, deletePromotion,
    tables, addTable, updateTableInfo, deleteTable, reorderTables,
    ingredients, addIngredient, adjustIngredientStock, menuItems, menuRecipes,
    suppliers = [], addSupplier, purchaseOrders = [], createPurchaseOrder, receivePurchaseOrder,
    stockMovements = [], updateRecipe,
    staffAccounts, addStaffAccount, resetStaffPassword, toggleAttendance,
    auditLogs,
    membersList, updateMemberProfile, redeemMemberPoints, issueBirthdayVoucher, deleteMemberData,
    privateReviews, sendPromoCampaign, addToast,
  } = useRestaurant();

  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (isOpen) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  // Promotions state
  const [promoForm, setPromoForm] = useState({
    code: '', label: '', type: 'percent', value: 10, minOrder: 0,
    maxUses: '', happyHourStart: '', happyHourEnd: '', expiry: '2026-12-31',
    giftItemName: '', memberTiers: [], applicableCategories: [],
  });

  // Tables state
  const [tableForm, setTableForm] = useState({ name: '', capacity: 4, area: 'indoor' });
  const [editingTableId, setEditingTableId] = useState(null);
  const [dragIdx, setDragIdx] = useState(null);

  // Inventory & Recipe state
  const [restockMap, setRestockMap] = useState({});
  const [stockActionType, setStockActionType] = useState('in');
  const [stockReason, setStockReason] = useState('');
  const [newIng, setNewIng] = useState({ name: '', unit: 'kg', stock: 0, min: 5, costPerUnit: 0, expiryDate: '' });
  const [supForm, setSupForm] = useState({ name: '', phone: '', note: '' });
  const [poForm, setPoForm] = useState({ supplierId: '', ingredientId: '', qty: 5 });
  const [recipeItem, setRecipeItem] = useState(1);
  const [recipeIng, setRecipeIng] = useState('NL02');
  const [recipeQty, setRecipeQty] = useState('0.2');

  // Staff state
  const [staffForm, setStaffForm] = useState({ username: '', password: '', name: '', title: 'Thu ngân', staffRole: 'cashier' });
  const [resetId, setResetId] = useState(null);
  const [newPass, setNewPass] = useState('');

  // CRM state
  const [crmMessage, setCrmMessage] = useState('🎉 Vị Ngon gửi tặng quý khách mã VIP20 giảm 20% cho bữa tối cuối tuần!');

  if (!isPresent) return null;

  const tabs = [
    { id: 'promotions', label: 'Khuyến mãi', icon: <Tag className="w-3.5 h-3.5" /> },
    { id: 'tables', label: 'Sơ đồ bàn', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'inventory', label: 'Kho & Định mức', icon: <Package className="w-3.5 h-3.5" /> },
    { id: 'staff', label: 'Nhân viên', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'audit', label: 'Nhật ký Audit', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'crm', label: 'CRM & Góp ý', icon: <MessageSquareHeart className="w-3.5 h-3.5" /> },
  ];

  const handleAddPromo = (e) => {
    e.preventDefault();
    if (!isManager) return addToast('🔒 Chỉ Quản lý mới được tạo mã khuyến mãi!', 'error');
    if (!promoForm.code.trim()) return;
    addPromotion({
      ...promoForm,
      value: Number(promoForm.value) || 0,
      minOrder: Number(promoForm.minOrder) || 0,
      maxUses: promoForm.maxUses ? Number(promoForm.maxUses) : null,
      usedCount: 0,
    });
    setPromoForm({
      code: '', label: '', type: 'percent', value: 10, minOrder: 0,
      maxUses: '', happyHourStart: '', happyHourEnd: '', expiry: '2026-12-31',
      giftItemName: '', memberTiers: [], applicableCategories: [],
    });
  };

  const handleSaveTable = (e) => {
    e.preventDefault();
    if (!isManager) return addToast('🔒 Chỉ Quản lý mới được sửa sơ đồ bàn!', 'error');
    if (editingTableId !== null) {
      updateTableInfo(editingTableId, {
        ...tableForm,
        name: tableForm.name.trim(),
        capacity: Number(tableForm.capacity),
      });
    } else {
      addTable(tableForm);
    }
    setTableForm({ name: '', capacity: 4, area: 'indoor' });
    setEditingTableId(null);
  };

  const startEditingTable = (table) => {
    setEditingTableId(table.id);
    setTableForm({ name: table.name, capacity: table.capacity, area: table.area });
  };

  const handleAddStaff = (e) => {
    e.preventDefault();
    if (!isManager) return addToast('🔒 Chỉ Quản lý mới được thêm nhân viên!', 'error');
    if (!staffForm.username.trim() || !staffForm.password.trim() || !staffForm.name.trim()) return;
    addStaffAccount(staffForm);
    setStaffForm({ username: '', password: '', name: '', title: 'Thu ngân', staffRole: 'cashier' });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Quản trị vận hành nhà hàng"
      description="Khuyến mãi · Sơ đồ bàn · Kho · Nhân viên · Nhật ký · CRM"
      width="1280px"
      className="animate-scale-up"
    >
        {/* Navigation Tabs */}
        <div className="px-4 py-2.5 bg-gray-100 border-b border-gray-200 flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-shrink-0">
          {tabs.map(tb => (
            <button
              key={tb.id}
              onClick={() => setActiveTab(tb.id)}
              className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 whitespace-nowrap transition-all ${
                activeTab === tb.id
                  ? 'bg-orange-500 text-white shadow'
                  : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
              }`}
            >
              {tb.icon}
              <span>{tb.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!isManager && ['promotions', 'tables', 'staff'].includes(activeTab) && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl p-3 text-xs font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 flex-shrink-0" />
              <span>Bạn đang đăng nhập với quyền Thu ngân (chỉ xem). Vui lòng đăng nhập tài khoản Quản lý để chỉnh sửa mục này.</span>
            </div>
          )}

          {/* 1. KHUYẾN MÃI */}
          {activeTab === 'promotions' && (
            <div className="space-y-4">
              {isManager && (
                <form onSubmit={handleAddPromo} className="bg-orange-50 border border-orange-200 rounded-2xl p-4 space-y-2.5 text-xs">
                  <h4 className="font-black text-orange-900 uppercase">➕ Tạo chương trình khuyến mãi (dùng chung pricing engine)</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input type="text" required placeholder="Mã (VD: HAPPY15)" value={promoForm.code} onChange={e => setPromoForm({ ...promoForm, code: e.target.value })} className="px-3 py-2 bg-white border rounded-xl font-mono font-bold uppercase" />
                    <input type="text" required placeholder="Mô tả ngắn" value={promoForm.label} onChange={e => setPromoForm({ ...promoForm, label: e.target.value })} className="px-3 py-2 bg-white border rounded-xl" />
                    <select value={promoForm.type} onChange={e => setPromoForm({ ...promoForm, type: e.target.value })} className="px-3 py-2 bg-white border rounded-xl font-bold">
                      <option value="percent">Giảm theo %</option>
                      <option value="fixed">Giảm tiền (VNĐ)</option>
                      <option value="bogo">Mua 1 Tặng 1</option>
                      <option value="free_item">Tặng món</option>
                    </select>
                    <input type="number" inputMode="numeric" placeholder="Giá trị (% hoặc đ)" value={promoForm.value} onChange={e => setPromoForm({ ...promoForm, value: e.target.value })} className="px-3 py-2 bg-white border rounded-xl font-bold" />
                    <input type="number" inputMode="numeric" placeholder="Đơn tối thiểu (đ)" value={promoForm.minOrder} onChange={e => setPromoForm({ ...promoForm, minOrder: e.target.value })} className="px-3 py-2 bg-white border rounded-xl" />
                    <input type="number" min="1" placeholder="Giới hạn lượt dùng" value={promoForm.maxUses} onChange={e => setPromoForm({ ...promoForm, maxUses: e.target.value })} className="px-3 py-2 bg-white border rounded-xl" />
                    <input type="time" value={promoForm.happyHourStart} onChange={e => setPromoForm({ ...promoForm, happyHourStart: e.target.value })} className="px-3 py-2 bg-white border rounded-xl" title="Happy Hour từ" />
                    <input type="time" value={promoForm.happyHourEnd} onChange={e => setPromoForm({ ...promoForm, happyHourEnd: e.target.value })} className="px-3 py-2 bg-white border rounded-xl" title="Happy Hour đến" />
                    <input type="date" value={promoForm.expiry} onChange={e => setPromoForm({ ...promoForm, expiry: e.target.value })} className="px-3 py-2 bg-white border rounded-xl" />
                    {promoForm.type === 'free_item' && (
                      <input type="text" placeholder="Tên món tặng kèm" value={promoForm.giftItemName} onChange={e => setPromoForm({ ...promoForm, giftItemName: e.target.value })} className="px-3 py-2 bg-white border rounded-xl col-span-2" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-gray-600">Hạng TV:</span>
                    {['bronze', 'silver', 'gold', 'platinum'].map(tier => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setPromoForm(p => ({ ...p, memberTiers: p.memberTiers.includes(tier) ? p.memberTiers.filter(x => x !== tier) : [...p.memberTiers, tier] }))}
                        className={`px-2 py-0.5 rounded-full font-bold border uppercase text-[10px] ${promoForm.memberTiers.includes(tier) ? 'bg-purple-600 text-white border-purple-600' : 'bg-white border-gray-200'}`}
                      >
                        {tier}
                      </button>
                    ))}
                    <span className="font-bold text-gray-600 ml-2">Danh mục:</span>
                    {MENU_CATEGORIES.filter(c => c.id !== 'all').map(cat => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setPromoForm(p => ({ ...p, applicableCategories: p.applicableCategories.includes(cat.id) ? p.applicableCategories.filter(x => x !== cat.id) : [...p.applicableCategories, cat.id] }))}
                        className={`px-2 py-0.5 rounded-full font-bold border text-[10px] ${promoForm.applicableCategories.includes(cat.id) ? 'bg-orange-600 text-white border-orange-600' : 'bg-white border-gray-200'}`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                  <button type="submit" className="bg-orange-500 text-white px-4 py-2 rounded-xl text-xs font-black btn-press">Lưu mã giảm giá</button>
                </form>
              )}

              <div className="grid sm:grid-cols-2 gap-2.5">
                {promotions.map(p => (
                  <div key={p.id} className="p-3.5 rounded-2xl border border-gray-200 bg-gray-50 flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-xs bg-dark-900 text-white px-2 py-0.5 rounded-lg">{p.code}</span>
                        <span className="font-bold text-xs">{p.label}</span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        {p.type === 'bogo' ? 'Mua 1 Tặng 1' : p.type === 'free_item' ? `Tặng ${p.giftItemName || 'món'}` : p.type === 'percent' ? `Giảm ${p.value}%` : `Giảm ${formatPrice(p.value)}`}
                        {' '}· Đơn từ {formatPrice(p.minOrder || 0)}
                        {p.happyHourStart && p.happyHourEnd ? ` · ${p.happyHourStart}-${p.happyHourEnd}` : ''}
                        {p.maxUses ? ` · Đã dùng ${p.usedCount || 0}/${p.maxUses}` : ''}
                        {' '}· HSD: {p.expiry}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        disabled={!isManager}
                        onClick={() => togglePromotion(p.id)}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-bold ${p.active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'}`}
                      >
                        {p.active ? 'Đang chạy' : 'Tạm tắt'}
                      </button>
                      {isManager && (
                        <button onClick={() => deletePromotion(p.id)} className="p-1.5 rounded-xl bg-red-50 text-red-600">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. SƠ ĐỒ BÀN (THÊM / SỬA / XÓA / KÉO THẢ VỊ TRÍ) */}
          {activeTab === 'tables' && (
            <div className="space-y-4">
              {isManager && (
                <form onSubmit={handleSaveTable} className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex flex-wrap items-center gap-2 text-xs">
                  <input type="text" required placeholder="Tên bàn (VD: Bàn 13 VIP)" value={tableForm.name} onChange={e => setTableForm({ ...tableForm, name: e.target.value })} className="px-3 py-2 bg-white border rounded-xl font-bold flex-1 min-w-[140px]" />
                  <input type="number" inputMode="numeric" required min="1" max="20" placeholder="Số chỗ" value={tableForm.capacity} onChange={e => setTableForm({ ...tableForm, capacity: e.target.value })} className="w-20 px-3 py-2 bg-white border rounded-xl font-bold" />
                  <select value={tableForm.area} onChange={e => setTableForm({ ...tableForm, area: e.target.value })} className="px-3 py-2 bg-white border rounded-xl font-bold">
                    <option value="indoor">Trong nhà</option>
                    <option value="garden">Sân vườn</option>
                    <option value="vip">Phòng VIP</option>
                  </select>
                  <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-xl font-black flex items-center gap-1 btn-press">
                    {editingTableId !== null ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {editingTableId !== null ? 'Lưu bàn' : 'Thêm bàn'}
                  </button>
                  {editingTableId !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTableId(null);
                        setTableForm({ name: '', capacity: 4, area: 'indoor' });
                      }}
                      className="px-3 py-2 rounded-xl bg-white border border-gray-200 font-bold"
                    >
                      Hủy sửa
                    </button>
                  )}
                </form>
              )}

              <p className="text-xs text-gray-500 font-semibold">💡 Kéo thả thẻ bàn (hoặc bấm mũi tên ↑↓) để sắp xếp lại thứ tự sơ đồ bàn ({tables.length} bàn):</p>
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {tables.map((t, idx) => (
                  <div
                    key={t.id}
                    draggable={isManager}
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (isManager && dragIdx !== null && dragIdx !== idx) {
                        reorderTables(dragIdx, idx);
                      }
                      setDragIdx(null);
                    }}
                    className="p-3 rounded-2xl border border-gray-200 bg-gray-50 flex items-center justify-between gap-2 cursor-move"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GripVertical className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="font-black text-xs truncate">{t.name}</p>
                        <p className="text-[11px] text-gray-500">{t.capacity} chỗ · {t.area}</p>
                      </div>
                    </div>
                    {isManager && (
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button onClick={() => startEditingTable(t)} className="p-1 rounded bg-white border text-blue-600" title="Sửa tên, sức chứa, khu vực">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => reorderTables(idx, idx - 1)} disabled={idx === 0} className="p-1 rounded bg-white border disabled:opacity-30"><ArrowUp className="w-3 h-3" /></button>
                        <button onClick={() => reorderTables(idx, idx + 1)} disabled={idx === tables.length - 1} className="p-1 rounded bg-white border disabled:opacity-30"><ArrowDown className="w-3 h-3" /></button>
                        <button
                          onClick={() => updateTableInfo(t.id, { area: t.area === 'indoor' ? 'garden' : t.area === 'garden' ? 'vip' : 'indoor' })}
                          className="px-2 py-1 rounded bg-white border text-[10px] font-bold"
                          title="Đổi khu vực"
                        >
                          Đổi KV
                        </button>
                        <button onClick={() => deleteTable(t.id)} className="p-1 rounded bg-red-50 text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. KHO, NHẬP/XUẤT/KIỂM/HAO HỤT, NHÀ CUNG CẤP & ĐƠN ĐẶT HÀNG */}
          {activeTab === 'inventory' && (
            <div className="space-y-4 text-xs">
              {isManager && (
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    if (!newIng.name.trim()) return;
                    addIngredient({ ...newIng, stock: Number(newIng.stock) || 0, min: Number(newIng.min) || 0, costPerUnit: Number(newIng.costPerUnit) || 0 });
                    setNewIng({ name: '', unit: 'kg', stock: 0, min: 5, costPerUnit: 0, expiryDate: '' });
                  }}
                  className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 grid grid-cols-2 sm:grid-cols-6 gap-2"
                >
                  <input required placeholder="Tên nguyên liệu *" value={newIng.name} onChange={e => setNewIng({ ...newIng, name: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl font-bold col-span-2 sm:col-span-1" />
                  <input placeholder="Đơn vị" value={newIng.unit} onChange={e => setNewIng({ ...newIng, unit: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
                  <input type="number" step="0.1" placeholder="Tồn đầu" value={newIng.stock} onChange={e => setNewIng({ ...newIng, stock: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
                  <input type="number" step="0.1" placeholder="Ngưỡng cảnh báo" value={newIng.min} onChange={e => setNewIng({ ...newIng, min: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
                  <input type="date" title="Hạn sử dụng" value={newIng.expiryDate} onChange={e => setNewIng({ ...newIng, expiryDate: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
                  <button type="submit" className="bg-emerald-600 text-white rounded-xl font-black px-3 py-1.5">+ Thêm NL</button>
                </form>
              )}

              <div className="flex flex-wrap items-center gap-2 bg-gray-50 p-2.5 rounded-xl border">
                <span className="font-bold">Thao tác kho:</span>
                <select value={stockActionType} onChange={e => setStockActionType(e.target.value)} className="bg-white border rounded-lg px-2 py-1 font-bold">
                  <option value="in">Nhập kho (+)</option>
                  <option value="out">Xuất kho (-)</option>
                  <option value="waste">Hao hụt / Hỏng (-)</option>
                  <option value="audit">Kiểm kho (đặt lại số)</option>
                </select>
                <input placeholder="Lý do (tùy chọn)..." value={stockReason} onChange={e => setStockReason(e.target.value)} className="flex-1 min-w-[160px] bg-white border rounded-lg px-2.5 py-1" />
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                {ingredients.map(ing => {
                  const isLow = ing.stock <= ing.min;
                  const daysLeft = ing.expiryDate ? Math.ceil((new Date(ing.expiryDate).getTime() - Date.now()) / 86400000) : null;
                  const expiringSoon = daysLeft !== null && daysLeft <= 7;
                  return (
                    <div key={ing.id} className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${isLow || expiringSoon ? 'bg-red-50 border-red-300' : 'bg-gray-50 border-gray-200'}`}>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-xs">{ing.name}</span>
                          {isLow && <span className="text-[10px] bg-red-600 text-white px-2 py-0.5 rounded-full font-bold">Sắp hết!</span>}
                          {expiringSoon && <span className="text-[10px] bg-amber-500 text-white px-2 py-0.5 rounded-full font-bold">HSD còn {daysLeft} ngày</span>}
                        </div>
                        <p className="text-gray-600 mt-0.5">
                          Tồn: <b className={isLow ? 'text-red-600' : 'text-emerald-700'}>{ing.stock} {ing.unit}</b> (Min {ing.min})
                          {ing.expiryDate ? ` · HSD: ${ing.expiryDate}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step="0.1"
                          placeholder="SL"
                          value={restockMap[ing.id] || ''}
                          onChange={e => setRestockMap({ ...restockMap, [ing.id]: e.target.value })}
                          className="w-16 px-2 py-1 bg-white border rounded-lg font-bold"
                        />
                        <button
                          onClick={() => {
                            const q = Number(restockMap[ing.id]);
                            if (!Number.isFinite(q) || q <= 0) return;
                            adjustIngredientStock(ing.id, stockActionType, q, stockReason);
                            setRestockMap({ ...restockMap, [ing.id]: '' });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                        >
                          Lưu
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Nhà cung cấp & Đơn đặt hàng */}
              <div className="grid md:grid-cols-2 gap-3">
                <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-3 space-y-2">
                  <h4 className="font-black text-blue-900">🚚 Nhà cung cấp ({suppliers.length})</h4>
                  <div className="flex gap-1.5">
                    <input placeholder="Tên NCC" value={supForm.name} onChange={e => setSupForm({ ...supForm, name: e.target.value })} className="flex-1 px-2 py-1 bg-white border rounded-lg" />
                    <input placeholder="SĐT" value={supForm.phone} onChange={e => setSupForm({ ...supForm, phone: e.target.value })} className="w-24 px-2 py-1 bg-white border rounded-lg" />
                    <button type="button" onClick={() => { if (supForm.name) { addSupplier(supForm); setSupForm({ name: '', phone: '', note: '' }); } }} className="px-2.5 py-1 bg-blue-600 text-white rounded-lg font-bold">Thêm</button>
                  </div>
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {suppliers.map(s => (
                      <p key={s.id} className="bg-white px-2.5 py-1 rounded-lg border border-blue-100"><b>{s.name}</b> · {s.phone} {s.note ? `(${s.note})` : ''}</p>
                    ))}
                  </div>
                </div>

                <div className="bg-purple-50/70 border border-purple-200 rounded-2xl p-3 space-y-2">
                  <h4 className="font-black text-purple-900">📋 Đơn đặt hàng NCC ({purchaseOrders.length})</h4>
                  <div className="flex flex-wrap gap-1.5">
                    <select value={poForm.ingredientId} onChange={e => setPoForm({ ...poForm, ingredientId: e.target.value })} className="flex-1 px-2 py-1 bg-white border rounded-lg font-bold">
                      <option value="">Chọn NL...</option>
                      {ingredients.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                    </select>
                    <input type="number" min="1" value={poForm.qty} onChange={e => setPoForm({ ...poForm, qty: e.target.value })} className="w-16 px-2 py-1 bg-white border rounded-lg font-bold" />
                    <button
                      type="button"
                      onClick={() => {
                        const ing = ingredients.find(i => i.id === poForm.ingredientId);
                        if (!ing) return;
                        createPurchaseOrder({ supplierId: poForm.supplierId || suppliers[0]?.id, ingredientId: ing.id, ingredientName: ing.name, qty: Number(poForm.qty) || 1 });
                      }}
                      className="px-2.5 py-1 bg-purple-600 text-white rounded-lg font-bold"
                    >
                      Đặt hàng
                    </button>
                  </div>
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {purchaseOrders.map(po => (
                      <div key={po.id} className="bg-white px-2.5 py-1 rounded-lg border border-purple-100 flex justify-between items-center">
                        <span><b>{po.id}</b> · {po.ingredientName} ×{po.qty}</span>
                        {po.status === 'pending' ? (
                          <button type="button" onClick={() => receivePurchaseOrder(po.id)} className="px-2 py-0.5 bg-emerald-600 text-white rounded font-bold">Nhận hàng</button>
                        ) : (
                          <span className="text-emerald-700 font-bold">Đã nhập</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Định mức món ăn (Tự động trừ kho khi bếp chuyển "Đang làm") */}
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-2">
                <h4 className="font-black text-amber-950 uppercase">⚖️ Định mức nguyên liệu (Tự trừ khi bếp bấm "Đang làm", hoàn khi hủy trước nấu)</h4>
                <div className="flex flex-wrap items-center gap-2">
                  <select value={recipeItem} onChange={e => setRecipeItem(Number(e.target.value))} className="px-3 py-1.5 bg-white border rounded-xl font-bold flex-1 min-w-[160px]">
                    {menuItems.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  <select value={recipeIng} onChange={e => setRecipeIng(e.target.value)} className="px-3 py-1.5 bg-white border rounded-xl font-bold">
                    {ingredients.map(i => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
                  </select>
                  <input type="number" step="0.05" value={recipeQty} onChange={e => setRecipeQty(e.target.value)} className="w-20 px-3 py-1.5 bg-white border rounded-xl font-bold" />
                  <button onClick={() => updateRecipe(recipeItem, recipeIng, recipeQty)} className="px-4 py-1.5 rounded-xl bg-amber-600 text-white font-black">Lưu định mức</button>
                </div>
                <p className="text-[11px] text-amber-800">
                  Đang gắn: {menuRecipes[recipeItem]?.map(r => `${ingredients.find(i => i.id === r.ingredientId)?.name}: ${r.qty}`).join(', ') || 'Chưa gắn'}
                </p>
              </div>

              {stockMovements.length > 0 && (
                <div className="space-y-1">
                  <h4 className="font-black text-gray-600 uppercase">Lịch sử biến động kho gần nhất ({stockMovements.length})</h4>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {stockMovements.slice(0, 15).map(m => (
                      <div key={m.id} className="bg-gray-50 border rounded-lg px-2.5 py-1 flex justify-between">
                        <span><b>{m.ingredientName}</b> · {m.reason}</span>
                        <span className="font-mono font-bold">{m.qty} {m.unit}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. QUẢN LÝ NHÂN VIÊN & CHẤM CÔNG */}
          {activeTab === 'staff' && (
            <div className="space-y-4">
              {isManager && (
                <form onSubmit={handleAddStaff} className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  <input type="text" required placeholder="Họ tên *" value={staffForm.name} onChange={e => setStaffForm({ ...staffForm, name: e.target.value })} className="px-3 py-2 bg-white border rounded-xl font-bold" />
                  <input type="text" required placeholder="Tên đăng nhập *" value={staffForm.username} onChange={e => setStaffForm({ ...staffForm, username: e.target.value })} className="px-3 py-2 bg-white border rounded-xl font-mono" />
                  <input type="text" required placeholder="Mật khẩu *" value={staffForm.password} onChange={e => setStaffForm({ ...staffForm, password: e.target.value })} className="px-3 py-2 bg-white border rounded-xl" />
                  <select value={staffForm.staffRole} onChange={e => setStaffForm({ ...staffForm, staffRole: e.target.value, title: e.target.value === 'manager' ? 'Quản lý' : e.target.value === 'kitchen' ? 'Đầu bếp' : 'Thu ngân' })} className="px-3 py-2 bg-white border rounded-xl font-bold">
                    <option value="cashier">Thu ngân / Phục vụ</option>
                    <option value="kitchen">Đầu bếp KDS</option>
                    <option value="manager">Quản lý</option>
                  </select>
                  <button type="submit" className="bg-emerald-600 text-white px-3 py-2 rounded-xl font-black btn-press">+ Thêm NV</button>
                </form>
              )}

              <div className="space-y-2">
                {staffAccounts.map(s => (
                  <div key={s.id} className="p-3 rounded-2xl border border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-xs">{s.name}</span>
                        <span className="text-[10px] font-mono bg-gray-200 px-2 py-0.5 rounded">{s.username}</span>
                        <span className="text-[10px] font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">{s.title}</span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        Trạng thái: <b className={s.checkedIn ? 'text-emerald-600' : 'text-gray-400'}>{s.checkedIn ? `Đang trong ca (Vào lúc ${s.checkInTime})` : 'Đã tan ca'}</b> · Tổng giờ tháng: <b>{s.totalHours}h</b>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => toggleAttendance(s.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${s.checkedIn ? 'bg-amber-100 text-amber-800' : 'bg-emerald-600 text-white'}`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>{s.checkedIn ? 'Check-out ca' : 'Check-in ca'}</span>
                      </button>
                      {isManager && (
                        resetId === s.id ? (
                          <div className="flex items-center gap-1">
                            <input type="text" placeholder="MK mới" value={newPass} onChange={e => setNewPass(e.target.value)} className="w-20 px-2 py-1 bg-white border rounded-lg text-xs" />
                            <button onClick={() => { if (newPass) { resetStaffPassword(s.id, newPass); setResetId(null); setNewPass(''); } }} className="px-2 py-1 bg-dark-900 text-white rounded-lg text-xs font-bold">Lưu</button>
                          </div>
                        ) : (
                          <button onClick={() => setResetId(s.id)} className="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-bold flex items-center gap-1">
                            <KeyRound className="w-3.5 h-3.5" /> Đổi MK
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. NHẬT KÝ THAO TÁC (AUDIT LOG) */}
          {activeTab === 'audit' && (
            <div className="space-y-2">
              {auditLogs.map(log => (
                <div key={log.id} className="p-3 rounded-2xl border border-gray-200 bg-gray-50 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-dark-900">{log.actor}</span>
                      <span className="text-[10px] bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full font-bold">{log.action}</span>
                    </div>
                    <p className="text-gray-600 mt-0.5">{log.detail}</p>
                  </div>
                  <span className="text-[11px] font-mono text-gray-400 flex-shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* 6. CRM KHÁCH HÀNG & GÓP Ý RIÊNG TƯ */}
          {activeTab === 'crm' && (
            <div className="space-y-4">
              {/* Gửi tin nhắn khuyến mãi */}
              <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 space-y-2">
                <h4 className="font-black text-xs text-purple-900 uppercase">📨 Gửi tin nhắn khuyến mãi (Zalo ZNS / SMS) tới {membersList.length} thành viên</h4>
                <div className="flex gap-2">
                  <input type="text" value={crmMessage} onChange={e => setCrmMessage(e.target.value)} className="flex-1 px-3 py-2 bg-white border border-purple-200 rounded-xl text-xs" />
                  <button onClick={() => sendPromoCampaign(membersList.length, crmMessage)} className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-black flex items-center gap-1 btn-press">
                    <Send className="w-3.5 h-3.5" /> Gửi ngay
                  </button>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="font-black text-xs text-gray-600 uppercase">Danh sách Thành viên ({membersList.length})</h4>
                  {membersList.map((m, idx) => (
                    <div key={idx} className="p-3 rounded-2xl border border-gray-200 bg-gray-50 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-black">{m.name} <span className="text-[10px] uppercase bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">{m.tier}</span></p>
                          <p className="text-gray-500 text-[11px]">{m.phone} · Giảm {m.discount}% · {m.points} điểm</p>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <button type="button" onClick={() => redeemMemberPoints(m.phone, 200, 'Voucher 50K')} className="px-2 py-1 rounded-lg bg-purple-100 text-purple-800 font-bold text-[10px]">Đổi quà (-200đ)</button>
                          <button type="button" onClick={() => issueBirthdayVoucher(m.phone)} className="px-2 py-1 rounded-lg bg-pink-100 text-pink-800 font-bold text-[10px]">🎂 Voucher SN</button>
                        </div>
                      </div>
                      <input
                        type="text"
                        defaultValue={m.preferenceNote || ''}
                        onBlur={e => { if (e.target.value !== (m.preferenceNote || '')) updateMemberProfile(m.phone, { preferenceNote: e.target.value }); }}
                        placeholder="Ghi chú sở thích khách..."
                        className="w-full px-2.5 py-1 bg-white border rounded-lg text-[11px]"
                      />
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <label className="flex items-center gap-1 font-bold text-gray-600">
                          <input type="checkbox" checked={m.marketingConsent !== false} onChange={e => updateMemberProfile(m.phone, { marketingConsent: e.target.checked })} />
                          Đồng ý nhận tin KM
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const blob = new Blob([JSON.stringify(m, null, 2)], { type: 'application/json' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url; a.download = `member-${m.phone}.json`; a.click();
                              URL.revokeObjectURL(url);
                            }}
                            className="text-blue-600 font-bold underline"
                          >
                            Xuất dữ liệu
                          </button>
                          {isManager && (
                            <button type="button" onClick={() => { if (window.confirm(`Xóa dữ liệu cá nhân của ${m.name} (${m.phone})?`)) deleteMemberData(m.phone); }} className="text-red-600 font-bold underline">
                              Xóa DL cá nhân
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <h4 className="font-black text-xs text-gray-600 uppercase">Hộp thư Góp ý riêng tư từ Khách ({privateReviews.length})</h4>
                  {privateReviews.length === 0 ? (
                    <div className="p-6 text-center text-xs text-gray-400 bg-gray-50 rounded-2xl border border-gray-200">
                      Chưa có đánh giá riêng tư nào gửi từ điện thoại khách hàng.
                    </div>
                  ) : (
                    privateReviews.map(rev => (
                      <div key={rev.id} className="p-3 rounded-2xl border border-amber-200 bg-amber-50/50 space-y-1 text-xs">
                        <div className="flex justify-between font-black">
                          <span>{rev.tableName}</span>
                          <span className="text-amber-600">Món {rev.foodRating}★ · Phục vụ {rev.serviceRating}★</span>
                        </div>
                        {rev.tags?.length > 0 && <p className="text-[11px] text-gray-600">{rev.tags.join(' · ')}</p>}
                        {rev.comment && <p className="italic text-gray-800">"{rev.comment}"</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
    </Modal>
  );
};

export default OperationsHubModal;

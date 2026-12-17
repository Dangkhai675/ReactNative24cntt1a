import React, { useState } from 'react';
import {
  X, Tag, LayoutGrid, Package, Users, ShieldCheck, MessageSquareHeart,
  Plus, Edit3, Trash2, KeyRound, Clock, GripVertical, Send, ArrowUp, ArrowDown,
  AlertTriangle, CheckCircle, Lock
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatPrice } from '../../data/mockData';

const OperationsHubModal = ({ isOpen, onClose, isManager, initialTab = 'promotions' }) => {
  const {
    promotions, addPromotion, togglePromotion, deletePromotion,
    tables, addTable, updateTableInfo, deleteTable, reorderTables,
    ingredients, menuItems, menuRecipes, restockIngredient, updateRecipe,
    staffAccounts, addStaffAccount, resetStaffPassword, toggleAttendance,
    auditLogs,
    membersList, privateReviews, sendPromoCampaign, addToast,
  } = useRestaurant();

  const [activeTab, setActiveTab] = useState(initialTab);

  // Promotions state
  const [promoForm, setPromoForm] = useState({ code: '', label: '', type: 'percent', value: 10, minOrder: 0, expiry: '2026-12-31' });

  // Tables state
  const [tableForm, setTableForm] = useState({ name: '', capacity: 4, area: 'indoor' });
  const [editingTableId, setEditingTableId] = useState(null);
  const [dragIdx, setDragIdx] = useState(null);

  // Inventory & Recipe state
  const [restockMap, setRestockMap] = useState({});
  const [recipeItem, setRecipeItem] = useState(1);
  const [recipeIng, setRecipeIng] = useState('NL02');
  const [recipeQty, setRecipeQty] = useState('0.2');

  // Staff state
  const [staffForm, setStaffForm] = useState({ username: '', password: '', name: '', title: 'Thu ngân', staffRole: 'cashier' });
  const [resetId, setResetId] = useState(null);
  const [newPass, setNewPass] = useState('');

  // CRM state
  const [crmMessage, setCrmMessage] = useState('🎉 Vị Ngon gửi tặng quý khách mã VIP20 giảm 20% cho bữa tối cuối tuần!');

  if (!isOpen) return null;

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
    });
    setPromoForm({ code: '', label: '', type: 'percent', value: 10, minOrder: 0, expiry: '2026-12-31' });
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-3xl max-w-5xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl text-dark-900 animate-scale-up" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 sm:p-5 bg-dark-900 text-white flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="font-black text-base sm:text-lg">TRUNG TÂM QUẢN TRỊ VẬN HÀNH NHÀ HÀNG</h2>
            <p className="text-xs text-gray-300">Khuyến mãi · Sơ đồ bàn kéo thả · Kho & Định mức · Nhân viên · Audit Log · CRM</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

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
                <form onSubmit={handleAddPromo} className="bg-orange-50 border border-orange-200 rounded-2xl p-4 space-y-2.5">
                  <h4 className="font-black text-xs text-orange-900 uppercase">➕ Tạo mã khuyến mãi mới</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <input type="text" required placeholder="Mã (VD: TET2026)" value={promoForm.code} onChange={e => setPromoForm({ ...promoForm, code: e.target.value })} className="px-3 py-2 bg-white border rounded-xl font-mono font-bold uppercase" />
                    <input type="text" required placeholder="Mô tả ngắn" value={promoForm.label} onChange={e => setPromoForm({ ...promoForm, label: e.target.value })} className="px-3 py-2 bg-white border rounded-xl" />
                    <select value={promoForm.type} onChange={e => setPromoForm({ ...promoForm, type: e.target.value })} className="px-3 py-2 bg-white border rounded-xl font-bold">
                      <option value="percent">Giảm theo %</option>
                      <option value="fixed">Giảm tiền (VNĐ)</option>
                    </select>
                    <input type="number" required placeholder="Giá trị (% hoặc đ)" value={promoForm.value} onChange={e => setPromoForm({ ...promoForm, value: e.target.value })} className="px-3 py-2 bg-white border rounded-xl font-bold" />
                    <input type="number" placeholder="Đơn tối thiểu (đ)" value={promoForm.minOrder} onChange={e => setPromoForm({ ...promoForm, minOrder: e.target.value })} className="px-3 py-2 bg-white border rounded-xl" />
                    <input type="date" value={promoForm.expiry} onChange={e => setPromoForm({ ...promoForm, expiry: e.target.value })} className="px-3 py-2 bg-white border rounded-xl" />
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
                        {p.type === 'percent' ? `Giảm ${p.value}%` : `Giảm ${formatPrice(p.value)}`} · Đơn từ {formatPrice(p.minOrder)} · HSD: {p.expiry}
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
                  <input type="number" required min="1" max="20" placeholder="Số chỗ" value={tableForm.capacity} onChange={e => setTableForm({ ...tableForm, capacity: e.target.value })} className="w-20 px-3 py-2 bg-white border rounded-xl font-bold" />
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

          {/* 3. KHO & ĐỊNH MỨC NGUYÊN LIỆU */}
          {activeTab === 'inventory' && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-2.5">
                {ingredients.map(ing => {
                  const isLow = ing.stock <= ing.min;
                  return (
                    <div key={ing.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${isLow ? 'bg-red-50 border-red-300' : 'bg-gray-50 border-gray-200'}`}>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-xs">{ing.name}</span>
                          {isLow && <span className="text-[10px] bg-red-600 text-white px-2 py-0.5 rounded-full font-bold">Sắp hết!</span>}
                        </div>
                        <p className="text-xs text-gray-600 mt-0.5">
                          Tồn: <b className={isLow ? 'text-red-600' : 'text-emerald-700'}>{ing.stock} {ing.unit}</b> (Tối thiểu {ing.min} {ing.unit})
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          placeholder="+SL"
                          value={restockMap[ing.id] || ''}
                          onChange={e => setRestockMap({ ...restockMap, [ing.id]: e.target.value })}
                          className="w-16 px-2 py-1 bg-white border rounded-lg text-xs font-bold"
                        />
                        <button
                          onClick={() => {
                            const q = Number(restockMap[ing.id]) || 5;
                            restockIngredient(ing.id, q);
                            setRestockMap({ ...restockMap, [ing.id]: '' });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                        >
                          Nhập
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Định mức món ăn (Tự động trừ kho khi khách gọi) */}
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2.5">
                <h4 className="font-black text-xs text-amber-950 uppercase">⚖️ Định mức nguyên liệu theo món (Tự động trừ kho khi gửi bếp)</h4>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select value={recipeItem} onChange={e => setRecipeItem(Number(e.target.value))} className="px-3 py-2 bg-white border rounded-xl font-bold flex-1 min-w-[160px]">
                    {menuItems.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  <select value={recipeIng} onChange={e => setRecipeIng(e.target.value)} className="px-3 py-2 bg-white border rounded-xl font-bold">
                    {ingredients.map(i => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
                  </select>
                  <input type="number" step="0.05" value={recipeQty} onChange={e => setRecipeQty(e.target.value)} className="w-20 px-3 py-2 bg-white border rounded-xl font-bold" />
                  <button onClick={() => updateRecipe(recipeItem, recipeIng, recipeQty)} className="px-4 py-2 rounded-xl bg-amber-600 text-white font-black">
                    Lưu định mức
                  </button>
                </div>
                <p className="text-[11px] text-amber-800">
                  Đang gắn: {menuRecipes[recipeItem]?.map(r => `${ingredients.find(i => i.id === r.ingredientId)?.name}: ${r.qty}`).join(', ') || 'Chưa gắn'}
                </p>
              </div>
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
                    <div key={idx} className="p-3 rounded-2xl border border-gray-200 bg-gray-50 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-black">{m.name} <span className="text-[10px] uppercase bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">{m.tier}</span></p>
                        <p className="text-gray-500 text-[11px]">{m.phone} · Giảm {m.discount}%</p>
                      </div>
                      <div className="text-right">
                        <span className="font-black text-purple-700">{m.points} điểm</span>
                        <p className="text-[10px] text-gray-400">~{formatPrice(m.points * 1000)} chi tiêu</p>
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
      </div>
    </div>
  );
};

export default OperationsHubModal;

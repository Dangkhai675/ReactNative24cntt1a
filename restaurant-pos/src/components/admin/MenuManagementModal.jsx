import React, { useState } from 'react';
import { X, Plus, Edit3, Trash2, Search, Lock, Utensils, ToggleLeft, ToggleRight } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { MENU_CATEGORIES, formatPrice } from '../../data/mockData';

const EMPTY_FORM = {
  name: '',
  category: 'main',
  price: '',
  image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400&q=80',
  description: '',
  sizes: 'Nhỏ, Vừa, Lớn',
  toppingsText: 'Thêm topping:20000',
  calories: 350,
  allergens: [],
};

const MenuManagementModal = ({ isOpen, onClose, isManager }) => {
  const { menuItems, addMenuItem, updateMenuItem, deleteMenuItem, toggleSoldOut } = useRestaurant();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  if (!isOpen) return null;

  const filtered = menuItems.filter(it => {
    const matchCat = catFilter === 'all' || it.category === catFilter;
    const matchQ = it.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchQ;
  });

  const openAdd = () => {
    if (!isManager) return;
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (item) => {
    if (!isManager) return;
    setEditingId(item.id);
    setForm({
      name: item.name,
      category: item.category,
      price: String(item.price),
      image: item.image || '',
      description: item.description || '',
      sizes: (item.sizes || []).join(', '),
      toppingsText: (item.toppings || []).map(t => `${t.name}:${t.price}`).join(', '),
      calories: item.calories || 350,
      allergens: item.allergens || [],
    });
    setShowForm(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!isManager) return;
    const parsedSizes = form.sizes.split(',').map(s => s.trim()).filter(Boolean);
    const parsedToppings = form.toppingsText
      .split(',')
      .map(part => {
        const [n, p] = part.split(':');
        return n?.trim() ? { name: n.trim(), price: Number(p) || 0 } : null;
      })
      .filter(Boolean);

    const payload = {
      name: form.name.trim(),
      category: form.category,
      price: Number(form.price) || 0,
      image: form.image.trim() || EMPTY_FORM.image,
      description: form.description.trim(),
      sizes: parsedSizes.length > 0 ? parsedSizes : ['Tiêu chuẩn'],
      toppings: parsedToppings,
      calories: Number(form.calories) || 0,
      allergens: form.allergens,
      labels: [],
    };

    if (editingId) {
      updateMenuItem(editingId, payload);
    } else {
      addMenuItem(payload);
    }
    setShowForm(false);
    setEditingId(null);
  };

  const toggleAllergen = (code) => {
    setForm(prev => ({
      ...prev,
      allergens: prev.allergens.includes(code)
        ? prev.allergens.filter(a => a !== code)
        : [...prev.allergens, code],
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] overflow-hidden flex flex-col shadow-2xl text-dark-900 animate-scale-up" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 sm:p-5 bg-dark-900 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base sm:text-lg">QUẢN LÝ THỰC ĐƠN (CRUD)</h2>
              <p className="text-xs text-gray-300">
                {isManager ? 'Toàn quyền thêm/sửa/xóa món, đổi giá & trạng thái bán' : 'Chế độ Thu ngân: Chỉ bật/tắt hết món (Sửa giá & xóa món cần quyền Quản lý)'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="p-3.5 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Tìm tên món ăn..."
                className="w-full pl-9 pr-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-medium outline-none focus:border-orange-500"
              />
            </div>
            <select
              value={catFilter}
              onChange={e => setCatFilter(e.target.value)}
              className="bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold"
            >
              {MENU_CATEGORIES.map(c => (
                <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
              ))}
            </select>
          </div>

          {isManager ? (
            <button
              onClick={openAdd}
              className="bg-orange-500 hover:bg-orange-600 text-white px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shadow btn-press"
            >
              <Plus className="w-4 h-4" /> Thêm món mới
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-100 text-amber-800 px-3 py-1.5 rounded-xl">
              <Lock className="w-3.5 h-3.5" /> Thu ngân không được sửa giá/xóa món
            </span>
          )}
        </div>

        {/* Form Add / Edit */}
        {showForm && isManager && (
          <form onSubmit={handleSave} className="p-4 bg-orange-50/70 border-b border-orange-200 space-y-3 overflow-y-auto max-h-72 flex-shrink-0">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-xs text-orange-900 uppercase">
                {editingId ? '✏️ Chỉnh sửa món ăn' : '➕ Thêm món mới vào thực đơn'}
              </h4>
              <button type="button" onClick={() => setShowForm(false)} className="text-xs font-bold text-gray-500 hover:text-black">Hủy</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <input
                type="text"
                required
                placeholder="Tên món ăn *"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                className="px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold"
              />
              <input
                type="number"
                required
                min="0"
                placeholder="Giá bán (VNĐ) *"
                value={form.price}
                onChange={e => setForm({ ...form, price: e.target.value })}
                className="px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold"
              />
              <select
                value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}
                className="px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold"
              >
                {MENU_CATEGORIES.filter(c => c.id !== 'all').map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <input
                type="text"
                placeholder="URL Ảnh món ăn"
                value={form.image}
                onChange={e => setForm({ ...form, image: e.target.value })}
                className="px-3 py-2 bg-white border border-gray-200 rounded-xl"
              />
              <input
                type="text"
                placeholder="Sizes (cách nhau dấu phẩy)"
                value={form.sizes}
                onChange={e => setForm({ ...form, sizes: e.target.value })}
                className="px-3 py-2 bg-white border border-gray-200 rounded-xl"
              />
              <input
                type="text"
                placeholder="Topping (Tên:Giá, Tên2:Giá)"
                value={form.toppingsText}
                onChange={e => setForm({ ...form, toppingsText: e.target.value })}
                className="px-3 py-2 bg-white border border-gray-200 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <input
                type="text"
                placeholder="Mô tả ngắn món ăn..."
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                className="px-3 py-2 bg-white border border-gray-200 rounded-xl"
              />
              <div className="flex items-center gap-2 flex-wrap bg-white px-3 py-1.5 rounded-xl border border-gray-200">
                <span className="font-bold text-[11px] text-gray-500">Dị ứng:</span>
                {[
                  { id: 'seafood', label: '🦐 Hải sản' },
                  { id: 'peanut', label: '🥜 Đậu phộng' },
                  { id: 'dairy', label: '🥛 Sữa' },
                  { id: 'gluten', label: '🌾 Gluten' },
                ].map(a => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleAllergen(a.id)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      form.allergens.includes(a.id) ? 'bg-red-500 text-white border-red-500' : 'bg-gray-50 text-gray-600 border-gray-200'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl font-black text-xs btn-press">
                {editingId ? 'Lưu thay đổi' : 'Tạo món mới'}
              </button>
            </div>
          </form>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filtered.map(item => {
            const avail = item.available !== false;
            return (
              <div key={item.id} className="p-3 rounded-2xl border border-gray-100 bg-gray-50/70 flex items-center gap-3">
                <img src={item.image} alt={item.name} className="w-14 h-14 rounded-xl object-cover flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-xs sm:text-sm truncate">{item.name}</h4>
                    {!avail && <span className="text-[10px] bg-red-100 text-red-700 font-black px-2 py-0.5 rounded-full">Hết món</span>}
                  </div>
                  <p className="text-[11px] text-gray-500 truncate">{item.description}</p>
                  <div className="flex items-center gap-2 mt-1 text-xs">
                    <span className="font-black text-orange-600">{formatPrice(item.price)}</span>
                    <span className="text-gray-400">·</span>
                    <span className="text-[11px] text-gray-500">{MENU_CATEGORIES.find(c => c.id === item.category)?.name}</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleSoldOut(item.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 border transition-all ${
                      avail ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                    title="Bật / Tắt trạng thái bán"
                  >
                    {avail ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                    <span className="hidden sm:inline">{avail ? 'Đang bán' : 'Tạm ngưng'}</span>
                  </button>

                  {isManager && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-600"
                        title="Sửa món / Đổi giá"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMenuItem(item.id)}
                        className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600"
                        title="Xóa món"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default MenuManagementModal;

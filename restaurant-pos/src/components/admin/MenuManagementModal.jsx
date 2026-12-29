import React, { useMemo, useState } from 'react';
import {
  Plus, Edit3, Trash2, Search, Lock, ToggleLeft, ToggleRight,
  Upload, Download, Eye, EyeOff, History, Layers
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { MENU_CATEGORIES, formatPrice } from '../../data/mockData';
import { KITCHEN_STATIONS, resolveItemStation, STATION_MAP } from '../../utils/kitchenUtils';
import Modal, { useModalPresence } from '../ui/Modal';

const PLACEHOLDER_IMG = 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400&q=80';
const LABEL_CHOICES = [
  { id: 'new', label: 'Mới' },
  { id: 'bestseller', label: 'Bán chạy' },
  { id: 'spicy', label: 'Cay' },
  { id: 'vegetarian', label: 'Chay' },
];
const ALLERGEN_CHOICES = [
  { id: 'seafood', label: '🦐 Hải sản' },
  { id: 'peanut', label: '🥜 Đậu phộng' },
  { id: 'dairy', label: '🥛 Sữa' },
  { id: 'gluten', label: '🌾 Gluten' },
];

const EMPTY_FORM = {
  name: '',
  nameEn: '',
  category: 'main',
  station: 'hot',
  price: '',
  costPrice: '',
  prepTime: '12',
  sellHours: '',
  remainingStock: '',
  sortOrder: '0',
  image: PLACEHOLDER_IMG,
  description: '',
  sizes: 'Tiêu chuẩn',
  toppingsText: '',
  calories: 350,
  allergens: [],
  labels: [],
  optionGroupIds: [],
  hidden: false,
  isCombo: false,
};

// Compress uploaded image to WebP using canvas
const compressImageToWebP = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = reject;
  reader.onload = () => {
    const img = new Image();
    img.onerror = reject;
    img.onload = () => {
      const maxDim = 640;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/webp', 0.78));
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

const MenuManagementModal = ({ isOpen, onClose, isManager }) => {
  const {
    menuItems, addMenuItem, updateMenuItem, deleteMenuItem, toggleSoldOut,
    optionGroups = [], addOptionGroup, deleteOptionGroup,
    priceHistory = [], bulkImportMenuItems, addToast,
  } = useRestaurant();
  const isPresent = useModalPresence(isOpen);

  const [tab, setTab] = useState('items'); // 'items' | 'options' | 'import' | 'history'
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  // Option group form
  const [ogForm, setOgForm] = useState({ name: '', required: false, minSelect: 0, maxSelect: 1, optionsText: 'Nhỏ:0, Lớn:20000' });

  // CSV import preview
  const [csvText, setCsvText] = useState('');

  const parsedImport = useMemo(() => {
    const lines = csvText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return { valid: [], errors: [] };
    const startIdx = /t[eê]n|name/i.test(lines[0]) ? 1 : 0;
    const valid = [];
    const errors = [];
    for (let i = startIdx; i < lines.length; i += 1) {
      const cols = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
      const [name, category, price, costPrice, station, nameEn] = cols;
      const rowNum = i + 1;
      if (!name) { errors.push(`Dòng ${rowNum}: Thiếu tên món.`); continue; }
      const pNum = Number(price);
      if (!Number.isFinite(pNum) || pNum < 0) { errors.push(`Dòng ${rowNum} (${name}): Giá bán không hợp lệ (${price}).`); continue; }
      valid.push({
        name,
        category: category || 'main',
        price: pNum,
        costPrice: Number(costPrice) || 0,
        station: station || 'hot',
        nameEn: nameEn || '',
        image: PLACEHOLDER_IMG,
      });
    }
    return { valid, errors };
  }, [csvText]);

  if (!isPresent) return null;

  const filtered = [...menuItems]
    .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0))
    .filter(it => {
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
      nameEn: item.nameEn || '',
      category: item.category,
      station: resolveItemStation(item, menuItems),
      price: String(item.price),
      costPrice: item.costPrice != null ? String(item.costPrice) : '',
      prepTime: String(item.prepTime || 12),
      sellHours: item.sellHours || '',
      remainingStock: item.remainingStock != null ? String(item.remainingStock) : '',
      sortOrder: String(item.sortOrder || 0),
      image: item.image || PLACEHOLDER_IMG,
      description: item.description || '',
      sizes: (item.sizes || []).join(', '),
      toppingsText: (item.toppings || []).map(t => `${t.name}:${t.price}`).join(', '),
      calories: item.calories || 0,
      allergens: item.allergens || [],
      labels: item.labels || [],
      optionGroupIds: item.optionGroupIds || [],
      hidden: Boolean(item.hidden),
      isCombo: Boolean(item.isCombo),
    });
    setShowForm(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!isManager) return;
    const parsedSizes = form.sizes.split(',').map(s => s.trim()).filter(Boolean);
    const parsedToppings = form.toppingsText.split(',').map(part => {
      const [n, p] = part.split(':');
      return n?.trim() ? { name: n.trim(), price: Number(p) || 0 } : null;
    }).filter(Boolean);

    const payload = {
      name: form.name.trim(),
      nameEn: form.nameEn.trim(),
      category: form.category,
      station: form.station || 'hot',
      price: Number(form.price) || 0,
      costPrice: form.costPrice !== '' ? Number(form.costPrice) : undefined,
      prepTime: Number(form.prepTime) || 12,
      sellHours: form.sellHours.trim(),
      remainingStock: form.remainingStock !== '' ? Number(form.remainingStock) : null,
      sortOrder: Number(form.sortOrder) || 0,
      image: form.image.trim() || PLACEHOLDER_IMG,
      description: form.description.trim(),
      sizes: parsedSizes.length > 0 ? parsedSizes : ['Tiêu chuẩn'],
      toppings: parsedToppings,
      calories: Number(form.calories) || 0,
      allergens: form.allergens,
      labels: form.labels,
      optionGroupIds: form.optionGroupIds,
      hidden: Boolean(form.hidden),
      isCombo: Boolean(form.isCombo),
    };
    if (editingId) updateMenuItem(editingId, payload);
    else addMenuItem(payload);
    setShowForm(false);
    setEditingId(null);
  };

  const handleImageFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const webpUrl = await compressImageToWebP(file);
      setForm(f => ({ ...f, image: webpUrl }));
      addToast('🖼️ Đã nén ảnh sang WebP thành công!', 'success');
    } catch {
      addToast('❌ Không nén được ảnh này.', 'error');
    }
  };

  const handleExportCsv = () => {
    const header = ['Ten mon', 'Danh muc', 'Gia ban', 'Gia von', 'Tram bep', 'Ten Anh'];
    const rows = menuItems.map(m => [m.name, m.category, m.price, m.costPrice ?? '', resolveItemStation(m, menuItems), m.nameEn || '']);
    const csv = '\uFEFF' + [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'thuc-don.csv';
    a.click();
    URL.revokeObjectURL(url);
    addToast('📊 Đã xuất file thực đơn CSV!', 'success');
  };

  const toggleArr = (key, val) => {
    setForm(prev => ({
      ...prev,
      [key]: prev[key].includes(val) ? prev[key].filter(x => x !== val) : [...prev[key], val],
    }));
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Quản lý thực đơn, tùy chọn & nhập/xuất CSV"
      description={isManager ? 'Đổi giá lưu lịch sử (hóa đơn cũ giữ giá snapshot), nén ảnh WebP, combo & tùy chọn dùng chung.' : 'Chế độ chỉ xem cho thu ngân (có thể bật/tắt hết món).'}
      width="1040px"
      className="animate-scale-up"
    >
      {/* Top Tabs */}
      <div className="px-4 py-2 bg-gray-100 border-b border-gray-200 flex gap-1.5 overflow-x-auto flex-shrink-0 text-xs font-black">
        {[
          { id: 'items', label: `Món ăn (${menuItems.length})` },
          { id: 'options', label: `Nhóm tùy chọn (${optionGroups.length})` },
          { id: 'import', label: 'Nhập / Xuất CSV' },
          { id: 'history', label: `Lịch sử đổi giá (${priceHistory.length})` },
        ].map(t => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`px-3 py-1.5 rounded-xl whitespace-nowrap ${tab === t.id ? 'bg-orange-600 text-white' : 'bg-white border border-gray-200 text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ITEMS */}
      {tab === 'items' && (
        <>
          <div className="p-3 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm tên món..." className="w-full pl-9 pr-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-medium" />
              </div>
              <select value={catFilter} onChange={e => setCatFilter(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-bold">
                <option value="all">Mọi danh mục</option>
                {MENU_CATEGORIES.filter(c => c.id !== 'all').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            {isManager ? (
              <button onClick={openAdd} className="bg-orange-500 hover:bg-orange-600 text-white px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1">
                <Plus className="w-4 h-4" /> Thêm món mới
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-100 text-amber-800 px-3 py-1.5 rounded-xl">
                <Lock className="w-3.5 h-3.5" /> Cần quyền Quản lý
              </span>
            )}
          </div>

          {showForm && isManager && (
            <form onSubmit={handleSave} className="p-4 bg-orange-50/70 border-b border-orange-200 space-y-2.5 overflow-y-auto max-h-80 text-xs flex-shrink-0">
              <div className="flex justify-between items-center">
                <h4 className="font-black text-orange-900 uppercase">{editingId ? 'Chỉnh sửa món' : 'Thêm món mới'}</h4>
                <button type="button" onClick={() => setShowForm(false)} className="font-bold text-gray-500">Hủy</button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input required placeholder="Tên món (VI) *" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl font-bold" />
                <input placeholder="English name" value={form.nameEn} onChange={e => setForm({ ...form, nameEn: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
                <input required type="number" min="0" placeholder="Giá bán (đ) *" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl font-bold" />
                <input type="number" min="0" placeholder="Giá vốn (đ)" value={form.costPrice} onChange={e => setForm({ ...form, costPrice: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
                <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl font-bold">
                  {MENU_CATEGORIES.filter(c => c.id !== 'all').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={form.station} onChange={e => setForm({ ...form, station: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl font-bold">
                  {KITCHEN_STATIONS.filter(s => s.id !== 'all').map(s => <option key={s.id} value={s.id}>{s.icon} {s.label}</option>)}
                </select>
                <input type="number" min="1" placeholder="Tgian làm (phút)" value={form.prepTime} onChange={e => setForm({ ...form, prepTime: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
                <input type="number" min="0" placeholder="SL giới hạn (để trống=∞)" value={form.remainingStock} onChange={e => setForm({ ...form, remainingStock: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input placeholder="URL ảnh hoặc tải lên bên cạnh" value={form.image} onChange={e => setForm({ ...form, image: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
                <label className="px-3 py-1.5 bg-white border border-dashed border-orange-400 rounded-xl font-bold text-orange-800 flex items-center justify-center gap-1 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Tải ảnh (nén WebP)
                  <input type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
                </label>
                <input placeholder="Giờ bán (VD: 11:00-14:00)" value={form.sellHours} onChange={e => setForm({ ...form, sellHours: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-gray-600">Nhãn:</span>
                {LABEL_CHOICES.map(l => (
                  <button key={l.id} type="button" onClick={() => toggleArr('labels', l.id)} className={`px-2 py-0.5 rounded-full font-bold border ${form.labels.includes(l.id) ? 'bg-orange-600 text-white border-orange-600' : 'bg-white border-gray-200'}`}>
                    {l.label}
                  </button>
                ))}
                <span className="font-bold text-gray-600 ml-2">Dị ứng:</span>
                {ALLERGEN_CHOICES.map(a => (
                  <button key={a.id} type="button" onClick={() => toggleArr('allergens', a.id)} className={`px-2 py-0.5 rounded-full font-bold border ${form.allergens.includes(a.id) ? 'bg-red-600 text-white border-red-600' : 'bg-white border-gray-200'}`}>
                    {a.label}
                  </button>
                ))}
              </div>
              {optionGroups.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-gray-600">Nhóm tùy chọn:</span>
                  {optionGroups.map(og => (
                    <button key={og.id} type="button" onClick={() => toggleArr('optionGroupIds', og.id)} className={`px-2.5 py-0.5 rounded-full font-bold border ${form.optionGroupIds.includes(og.id) ? 'bg-purple-600 text-white border-purple-600' : 'bg-white border-gray-200'}`}>
                      {og.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1 font-bold"><input type="checkbox" checked={form.hidden} onChange={e => setForm({ ...form, hidden: e.target.checked })} /> Ẩn món</label>
                  <label className="flex items-center gap-1 font-bold"><input type="checkbox" checked={form.isCombo} onChange={e => setForm({ ...form, isCombo: e.target.checked })} /> Combo / Set menu</label>
                  <input type="number" placeholder="Thứ tự" value={form.sortOrder} onChange={e => setForm({ ...form, sortOrder: e.target.value })} className="w-16 px-2 py-1 bg-white border rounded-lg" />
                </div>
                <button type="submit" className="bg-emerald-600 text-white px-5 py-1.5 rounded-xl font-black">{editingId ? 'Lưu thay đổi' : 'Tạo món'}</button>
              </div>
            </form>
          )}

          <div className="flex-1 overflow-y-auto p-4 space-y-2 max-h-[55vh]">
            {filtered.map(item => {
              const avail = item.available !== false;
              const st = STATION_MAP[resolveItemStation(item, menuItems)];
              return (
                <div key={item.id} className={`p-3 rounded-2xl border flex items-center gap-3 ${item.hidden ? 'bg-gray-100 opacity-70' : 'bg-gray-50/80 border-gray-200'}`}>
                  <img src={item.image || PLACEHOLDER_IMG} alt={item.name} className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="font-black text-xs sm:text-sm truncate">{item.name}</h4>
                      {item.nameEn && <span className="text-[11px] text-gray-500">({item.nameEn})</span>}
                      {item.isCombo && <span className="text-[10px] bg-purple-100 text-purple-800 px-1.5 rounded font-bold">COMBO</span>}
                      {item.hidden && <span className="text-[10px] bg-gray-300 text-gray-800 px-1.5 rounded font-bold">Đang ẩn</span>}
                      {!avail && <span className="text-[10px] bg-red-100 text-red-700 font-black px-2 py-0.5 rounded-full">Hết món</span>}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-xs flex-wrap">
                      <span className="font-black text-orange-600">{formatPrice(item.price)}</span>
                      {item.costPrice != null && <span className="text-[11px] text-gray-500">Vốn: {formatPrice(item.costPrice)}</span>}
                      {st && <span className="text-[10px] font-bold bg-gray-200 px-2 py-0.5 rounded-full">{st.icon} {st.label}</span>}
                      {item.prepTime && <span className="text-[11px] text-gray-500">{item.prepTime}p</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button type="button" onClick={() => toggleSoldOut(item.id)} className={`px-2 py-1 rounded-xl text-[11px] font-bold border ${avail ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                      {avail ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                    </button>
                    {isManager && (
                      <>
                        <button type="button" onClick={() => updateMenuItem(item.id, { hidden: !item.hidden })} className="p-1.5 rounded-xl bg-white border text-gray-600" title={item.hidden ? 'Hiện món' : 'Ẩn món'}>
                          {item.hidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                        <button type="button" onClick={() => openEdit(item)} className="p-1.5 rounded-xl bg-blue-50 text-blue-600"><Edit3 className="w-4 h-4" /></button>
                        <button type="button" onClick={() => deleteMenuItem(item.id)} className="p-1.5 rounded-xl bg-red-50 text-red-600"><Trash2 className="w-4 h-4" /></button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* TAB 2: OPTION GROUPS */}
      {tab === 'options' && (
        <div className="p-4 space-y-3 text-xs overflow-y-auto max-h-[60vh]">
          {isManager && (
            <form
              onSubmit={e => {
                e.preventDefault();
                if (!ogForm.name.trim()) return;
                const options = ogForm.optionsText.split(',').map(p => {
                  const [n, d] = p.split(':');
                  return n?.trim() ? { name: n.trim(), priceDelta: Number(d) || 0 } : null;
                }).filter(Boolean);
                addOptionGroup({ name: ogForm.name.trim(), required: ogForm.required, minSelect: Number(ogForm.minSelect) || 0, maxSelect: Number(ogForm.maxSelect) || 1, options });
                setOgForm({ name: '', required: false, minSelect: 0, maxSelect: 1, optionsText: '' });
              }}
              className="bg-purple-50 border border-purple-200 rounded-2xl p-3 space-y-2"
            >
              <p className="font-black text-purple-900 flex items-center gap-1"><Layers className="w-4 h-4" /> Tạo nhóm tùy chọn dùng chung (Size, Đường, Đá, Cay, Topping)</p>
              <div className="grid sm:grid-cols-4 gap-2">
                <input required placeholder="Tên nhóm *" value={ogForm.name} onChange={e => setOgForm({ ...ogForm, name: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl font-bold" />
                <input placeholder="Tối thiểu" type="number" min="0" value={ogForm.minSelect} onChange={e => setOgForm({ ...ogForm, minSelect: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
                <input placeholder="Tối đa" type="number" min="1" value={ogForm.maxSelect} onChange={e => setOgForm({ ...ogForm, maxSelect: e.target.value })} className="px-2.5 py-1.5 bg-white border rounded-xl" />
                <label className="flex items-center gap-1.5 font-bold"><input type="checkbox" checked={ogForm.required} onChange={e => setOgForm({ ...ogForm, required: e.target.checked })} /> Bắt buộc chọn</label>
              </div>
              <div className="flex gap-2">
                <input placeholder="Danh sách: Tên:Giá, Tên2:Giá2 (VD: Trân châu:10000, Phô mai:15000)" value={ogForm.optionsText} onChange={e => setOgForm({ ...ogForm, optionsText: e.target.value })} className="flex-1 px-2.5 py-1.5 bg-white border rounded-xl" />
                <button type="submit" className="px-4 py-1.5 rounded-xl bg-purple-600 text-white font-black">Tạo nhóm</button>
              </div>
            </form>
          )}
          <div className="space-y-2">
            {optionGroups.map(g => (
              <div key={g.id} className="p-3 rounded-2xl border bg-gray-50 flex items-center justify-between gap-2">
                <div>
                  <p className="font-black">{g.name} <span className="text-[10px] font-bold text-gray-500">({g.required ? 'Bắt buộc' : 'Tùy chọn'} · {g.minSelect}-{g.maxSelect} mục)</span></p>
                  <p className="text-gray-600 mt-0.5">{(g.options || []).map(o => `${o.name}${o.priceDelta ? ` (+${formatPrice(o.priceDelta)})` : ''}`).join(' · ')}</p>
                </div>
                {isManager && <button type="button" onClick={() => deleteOptionGroup(g.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600"><Trash2 className="w-4 h-4" /></button>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: IMPORT / EXPORT CSV */}
      {tab === 'import' && (
        <div className="p-4 space-y-3 text-xs overflow-y-auto max-h-[60vh]">
          <div className="flex items-center justify-between">
            <p className="font-bold text-gray-700">Định dạng CSV: <code>Tên món, danh_mục, giá_bán, giá_vốn, trạm_bếp, tên_Anh</code></p>
            <button type="button" onClick={handleExportCsv} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> Xuất CSV hiện tại
            </button>
          </div>
          <textarea
            rows={5}
            value={csvText}
            onChange={e => setCsvText(e.target.value)}
            placeholder={'Phở Bò Đặc Biệt, main, 95000, 40000, hot, Special Beef Pho\nTrà Sen Vàng, drinks, 55000, 15000, bar, Golden Lotus Tea'}
            className="w-full p-3 border rounded-2xl font-mono text-xs"
          />
          {parsedImport.errors.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 space-y-1 text-red-700 font-bold">
              {parsedImport.errors.map((err, i) => <p key={i}>❌ {err}</p>)}
            </div>
          )}
          {parsedImport.valid.length > 0 && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-2">
              <p className="font-black text-emerald-900">Xem trước {parsedImport.valid.length} dòng hợp lệ:</p>
              <div className="space-y-1">
                {parsedImport.valid.slice(0, 8).map((r, i) => (
                  <p key={i}>• <b>{r.name}</b> ({r.category} · {r.station}) — {formatPrice(r.price)}</p>
                ))}
              </div>
              {isManager && (
                <button
                  type="button"
                  onClick={() => {
                    bulkImportMenuItems(parsedImport.valid);
                    setCsvText('');
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-black"
                >
                  Xác nhận nhập {parsedImport.valid.length} món
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PRICE HISTORY */}
      {tab === 'history' && (
        <div className="p-4 space-y-2 text-xs overflow-y-auto max-h-[60vh]">
          <p className="text-gray-600 flex items-center gap-1"><History className="w-4 h-4" /> Hóa đơn cũ luôn giữ nguyên snapshot tên & giá tại thời điểm bán.</p>
          {priceHistory.length === 0 ? (
            <p className="text-center text-gray-400 py-8">Chưa có lịch sử thay đổi giá món nào.</p>
          ) : (
            priceHistory.map(h => (
              <div key={h.id} className="p-3 rounded-xl bg-gray-50 border flex justify-between items-center">
                <div>
                  <p className="font-bold">{h.itemName}</p>
                  <p className="text-gray-500">{h.changedBy} · {new Date(h.changedAt).toLocaleString('vi-VN')}</p>
                </div>
                <span className="font-mono font-black text-orange-700">{formatPrice(h.oldPrice)} → {formatPrice(h.newPrice)}</span>
              </div>
            ))
          )}
        </div>
      )}
    </Modal>
  );
};

export default MenuManagementModal;

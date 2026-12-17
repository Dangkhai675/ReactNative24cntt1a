import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  ChefHat,
  Users,
  Wallet,
  X,
  Plus,
  ArrowRight,
  Loader,
  CheckCircle,
  RefreshCw,
  Flame,
  Salad,
  Beer,
  PartyPopper,
  Info,
} from 'lucide-react';
import { MENU_ITEMS, formatPrice } from '../data/mockData';

const CALORIE_MAP = {
  1: 220, // Gỏi Cuốn Tôm Thịt
  2: 380, // Chả Giò Hải Sản
  3: 560, // Cơm Gà Nướng Mật Ong
  4: 490, // Bò Nướng Lá Lốt
  5: 450, // Mì Quảng
  6: 780, // Lẩu Thái
  7: 680, // Bò Nhúng Dấm
  8: 120, // Nước Ép Dưa Hấu
  9: 140, // Trà Vải Đào
  10: 190, // Bia Thủ Công
  11: 240, // Bánh Flan
  12: 280, // Chè Ba Màu
  13: 540, // Cơm Chiên
  14: 210, // Súp Bí Đỏ
  15: 230, // Cà Phê Trứng
};

const TASTE_OPTIONS = [
  { id: 'spicy', label: 'Thích cay', icon: '🌶️', desc: 'Đậm đà, bùng nổ vị giác' },
  { id: 'light', label: 'Thanh đạm', icon: '🥗', desc: 'Thanh khiết, ít béo, nhiều rau' },
  { id: 'party', label: 'Nhậu lai rai', icon: '🍺', desc: 'Mồi bén, bia mát lạnh cùng bạn bè' },
  { id: 'special', label: 'Dịp đặc biệt', icon: '🎂', desc: 'Thịnh soạn, cao cấp cho ngày vui' },
];

const BUDGET_OPTIONS = [
  { id: 'low', label: '< 150k', value: 130000, desc: 'Tiết kiệm, no bụng' },
  { id: 'mid', label: '150 - 300k', value: 240000, desc: 'Hài hòa, trọn vị' },
  { id: 'high', label: '> 300k', value: 380000, desc: 'Thịnh soạn, sang trọng' },
];

export const AIRecommender = ({ onClose, onAddCombo, menuItems }) => {
  const itemsPool = menuItems && menuItems.length > 0 ? menuItems : MENU_ITEMS;

  // Step state (1: Input preferences, 2: Loading, 3: Result)
  const [step, setStep] = useState(1);
  const [diners, setDiners] = useState(2);
  const [selectedBudget, setSelectedBudget] = useState('mid');
  const [selectedTaste, setSelectedTaste] = useState('spicy');
  const [recommendedItems, setRecommendedItems] = useState([]);
  const [loadingTextIndex, setLoadingTextIndex] = useState(0);

  const loadingPhrases = [
    'Đang phân tích khẩu vị yêu thích...',
    'Đang tối ưu hóa thực đơn theo ngân sách...',
    'Đầu bếp AI đang chuẩn bị combo hoàn hảo nhất...',
  ];

  // Pure JS AI Recommendation Logic
  const generateRecommendation = () => {
    setStep(2);

    let phraseInterval = setInterval(() => {
      setLoadingTextIndex((prev) => (prev + 1) % loadingPhrases.length);
    }, 450);

    setTimeout(() => {
      clearInterval(phraseInterval);

      const budgetObj = BUDGET_OPTIONS.find((b) => b.id === selectedBudget) || BUDGET_OPTIONS[1];
      const targetBudgetTotal = budgetObj.value * diners;

      // Score items according to taste preference
      const scoredItems = itemsPool.map((item) => {
        let score = 0;
        const labels = item.labels || [];
        const nameLower = item.name.toLowerCase();
        const descLower = item.description.toLowerCase();

        if (selectedTaste === 'spicy') {
          if (labels.includes('spicy') || descLower.includes('cay') || nameLower.includes('lẩu thái')) score += 15;
          if (item.category === 'main' || item.category === 'hotpot') score += 5;
        } else if (selectedTaste === 'light') {
          if (labels.includes('vegetarian') || descLower.includes('rau') || nameLower.includes('cuốn') || nameLower.includes('súp')) score += 15;
          if (item.category === 'appetizer') score += 6;
          if (item.category === 'drinks' && !nameLower.includes('bia')) score += 5;
        } else if (selectedTaste === 'party') {
          if (nameLower.includes('bia') || item.category === 'drinks') score += 15;
          if (labels.includes('spicy') || nameLower.includes('nướng') || nameLower.includes('chả giò') || nameLower.includes('lẩu')) score += 12;
        } else if (selectedTaste === 'special') {
          if (item.category === 'hotpot' || nameLower.includes('lẩu') || nameLower.includes('bò') || nameLower.includes('gà nướng')) score += 15;
          if (item.category === 'dessert') score += 8;
        }

        // Budget suitability: penalize items that are disproportionately too expensive for low budget
        if (selectedBudget === 'low' && item.price > 200000 && diners < 3) {
          score -= 10;
        }
        if (selectedBudget === 'high' && item.price >= 140000) {
          score += 6;
        }

        return { ...item, score };
      });

      // Sort scored items descending
      scoredItems.sort((a, b) => b.score - a.score);

      // Select a balanced combo of 3 to 5 items covering:
      // (1) 1 Appetizer, (2) 1-2 Mains / Hotpot, (3) 1 Drink, (4) 1 Dessert
      const combo = [];
      const usedCategories = new Set();

      const appetizers = scoredItems.filter((i) => i.category === 'appetizer');
      const mains = scoredItems.filter((i) => i.category === 'main' || i.category === 'hotpot');
      const drinks = scoredItems.filter((i) => i.category === 'drinks');
      const desserts = scoredItems.filter((i) => i.category === 'dessert');

      // Pick top main/hotpot
      if (mains.length > 0) {
        // If party or special or >= 3 diners, pick hotpot if budget allows
        if ((selectedTaste === 'special' || selectedTaste === 'party' || diners >= 3) && mains.some((m) => m.category === 'hotpot')) {
          const hotpot = mains.find((m) => m.category === 'hotpot');
          combo.push(hotpot);
        } else {
          combo.push(mains[0]);
        }
      }

      // Pick top appetizer
      if (appetizers.length > 0) {
        combo.push(appetizers[0]);
      }

      // Pick drinks
      if (drinks.length > 0) {
        if (selectedTaste === 'party') {
          const beer = drinks.find((d) => d.name.toLowerCase().includes('bia')) || drinks[0];
          combo.push(beer);
        } else {
          combo.push(drinks[0]);
        }
      }

      // For 2 or more diners, add secondary main or dessert
      if (diners >= 2 && mains.length > 1) {
        const secondMain = mains.find((m) => !combo.some((c) => c.id === m.id));
        if (secondMain) combo.push(secondMain);
      }

      // Pick dessert
      if (desserts.length > 0 && combo.length < 5) {
        combo.push(desserts[0]);
      }

      // Ensure between 3 and 5 items
      const finalCombo = combo.slice(0, 5);
      setRecommendedItems(finalCombo);
      setStep(3);
    }, 1500);
  };

  // Compute metrics
  const totalPrice = useMemo(() => {
    return recommendedItems.reduce((sum, item) => sum + (item.price || 0), 0);
  }, [recommendedItems]);

  const totalCalories = useMemo(() => {
    return recommendedItems.reduce((sum, item) => sum + (CALORIE_MAP[item.id] || 320), 0);
  }, [recommendedItems]);

  const currentBudgetLabel = useMemo(() => {
    return BUDGET_OPTIONS.find((b) => b.id === selectedBudget)?.label || '150-300k';
  }, [selectedBudget]);

  const tasteDescription = useMemo(() => {
    switch (selectedTaste) {
      case 'spicy':
        return 'Hương vị cay nồng bùng nổ, đậm đà kích thích vị giác cùng món nướng và lẩu.';
      case 'light':
        return 'Thực đơn thanh khiết, nhiều rau xanh, giải nhiệt và rất tốt cho sức khỏe.';
      case 'party':
        return 'Combo nhậu lai rai cực bén cùng bia mát lạnh và các món chiên nướng hấp dẫn.';
      case 'special':
        return 'Bữa tiệc thịnh soạn, trang trọng với các món đặc sắc nhất cho ngày kỷ niệm.';
      default:
        return 'Thực đơn cân đối dinh dưỡng và hương vị chuẩn vị Việt.';
    }
  }, [selectedTaste]);

  const handleAddAllToCart = () => {
    if (typeof onAddCombo === 'function') {
      onAddCombo(recommendedItems);
    }
    onClose?.();
  };

  const handleRemoveItem = (id) => {
    setRecommendedItems((prev) => prev.filter((i) => i.id !== id));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-slide-up border border-gray-100"
        style={{ maxHeight: '92vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header */}
        <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 p-5 text-white relative flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-inner">
                <ChefHat className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-yellow-200" />
                  <span className="text-xs uppercase font-extrabold tracking-wider text-yellow-100">
                    Smart Restaurant AI
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black leading-tight">
                  AI Gợi ý món hôm nay
                </h2>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-black/15 hover:bg-black/30 text-white flex items-center justify-center transition-all duration-150 active:scale-95"
              title="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* STEP 1: PREFERENCE SELECTION */}
          {step === 1 && (
            <div className="space-y-6 animate-fade-in">
              {/* Stepper: Number of Diners */}
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-gray-800 font-bold text-sm sm:text-base">
                    <Users className="w-5 h-5 text-orange-500" />
                    <span>Số lượng người dùng bữa</span>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700">
                    {diners} người
                  </span>
                </div>

                <div className="flex items-center justify-between bg-white rounded-xl p-2 border border-gray-200">
                  <span className="text-xs text-gray-500 pl-2">Chọn từ 1 đến 8 người</span>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setDiners((d) => Math.max(1, d - 1))}
                      disabled={diners <= 1}
                      className="w-9 h-9 rounded-xl bg-gray-100 disabled:opacity-40 text-gray-700 hover:bg-gray-200 flex items-center justify-center font-bold text-lg transition-all active:scale-95"
                    >
                      -
                    </button>
                    <span className="w-8 text-center font-black text-gray-900 text-lg">
                      {diners}
                    </span>
                    <button
                      onClick={() => setDiners((d) => Math.min(8, d + 1))}
                      disabled={diners >= 8}
                      className="w-9 h-9 rounded-xl bg-orange-500 disabled:opacity-40 text-white hover:bg-orange-600 flex items-center justify-center font-bold text-lg transition-all active:scale-95 shadow-md shadow-orange-500/20"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Budget Selection */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Wallet className="w-5 h-5 text-orange-500" />
                  <label className="text-sm sm:text-base font-bold text-gray-800">
                    Ngân sách dự kiến / người
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {BUDGET_OPTIONS.map((b) => {
                    const isSelected = selectedBudget === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBudget(b.id)}
                        className={`p-3.5 rounded-2xl border-2 text-left transition-all duration-200 ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50/70 text-orange-900 shadow-sm'
                            : 'border-gray-200 hover:border-gray-300 bg-white text-gray-700'
                        }`}
                      >
                        <div className="font-extrabold text-sm sm:text-base">{b.label}</div>
                        <div className="text-[11px] text-gray-500 mt-1 leading-snug">{b.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Taste Preference Selection */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-5 h-5 text-orange-500" />
                  <label className="text-sm sm:text-base font-bold text-gray-800">
                    Khẩu vị & Không khí bữa ăn
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {TASTE_OPTIONS.map((taste) => {
                    const isSelected = selectedTaste === taste.id;
                    return (
                      <button
                        key={taste.id}
                        type="button"
                        onClick={() => setSelectedTaste(taste.id)}
                        className={`p-4 rounded-2xl border-2 text-left transition-all duration-200 ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50/70 shadow-md ring-2 ring-orange-500/20'
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-2xl">{taste.icon}</span>
                          <span className={`font-bold text-sm ${isSelected ? 'text-orange-900' : 'text-gray-900'}`}>
                            {taste.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-500 mt-1.5 leading-snug">{taste.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Submit CTA */}
              <button
                type="button"
                onClick={generateRecommendation}
                className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:from-orange-600 hover:to-amber-600 text-white font-extrabold text-base shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2.5 transition-all duration-200 active:scale-[0.99]"
              >
                <Sparkles className="w-5 h-5 text-yellow-200" />
                <span>AI Gợi Ý Combo Món Ngay</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* STEP 2: FAKE AI LOADING */}
          {step === 2 && (
            <div className="py-16 text-center space-y-5 animate-fade-in">
              <div className="relative w-20 h-20 mx-auto">
                <div className="absolute inset-0 rounded-full border-4 border-orange-200 border-t-orange-500 animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <ChefHat className="w-8 h-8 text-orange-500 animate-bounce" />
                </div>
              </div>
              <div>
                <h3 className="font-extrabold text-gray-900 text-lg sm:text-xl">
                  AI đang tư duy thực đơn...
                </h3>
                <p className="text-sm text-gray-500 mt-1 h-6 transition-all duration-300">
                  {loadingPhrases[loadingTextIndex]}
                </p>
              </div>
              <div className="flex justify-center gap-1.5 pt-2">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-ping" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping delay-150" />
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-500 animate-ping delay-300" />
              </div>
            </div>
          )}

          {/* STEP 3: RECOMMENDATION RESULT */}
          {step === 3 && (
            <div className="space-y-5 animate-fade-in">
              {/* Summary Banner */}
              <div className="bg-gradient-to-br from-orange-50 via-amber-50 to-orange-50/50 rounded-2xl p-4 border border-orange-200">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-700 uppercase tracking-wider bg-orange-200/60 px-2 py-0.5 rounded-md mb-1">
                      <Sparkles className="w-3 h-3" /> Combo Đề Xuất Hoàn Hảo
                    </span>
                    <h3 className="font-black text-gray-900 text-base sm:text-lg">
                      Phù hợp cho {diners} người, ngân sách ~{currentBudgetLabel}/người
                    </h3>
                    <p className="text-xs text-gray-600 mt-1">{tasteDescription}</p>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-orange-200/60 flex items-center justify-between text-xs sm:text-sm">
                  <div className="flex items-center gap-1 text-gray-600">
                    <Flame className="w-4 h-4 text-orange-500" />
                    <span>Ước tính:</span>
                    <strong className="text-gray-900">{totalCalories.toLocaleString('vi-VN')} kcal</strong>
                  </div>
                  <div className="text-right">
                    <span className="text-gray-500 text-xs mr-1">Tổng cộng:</span>
                    <span className="font-black text-orange-600 text-base sm:text-lg">
                      {formatPrice(totalPrice)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Combo Items List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider px-1">
                  <span>Món trong combo ({recommendedItems.length} món)</span>
                  <span>Đơn giá</span>
                </div>

                {recommendedItems.map((item, index) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-3 bg-white hover:bg-gray-50 rounded-2xl border border-gray-100 shadow-sm transition-all duration-150"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-16 h-16 rounded-xl object-cover flex-shrink-0 border border-gray-200"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 text-xs font-black flex items-center justify-center flex-shrink-0">
                          {index + 1}
                        </span>
                        <h4 className="font-bold text-sm text-gray-900 truncate">{item.name}</h4>
                      </div>
                      <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">{item.description}</p>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-gray-400">
                        <span>🔥 ~{CALORIE_MAP[item.id] || 320} kcal</span>
                        {item.labels?.length > 0 && (
                          <span className="text-orange-600 font-medium">
                            · {item.labels[0]}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                      <span className="font-bold text-sm text-orange-600">
                        {formatPrice(item.price)}
                      </span>
                      <button
                        onClick={() => handleRemoveItem(item.id)}
                        className="text-[11px] text-gray-400 hover:text-red-500 p-1 rounded transition-colors"
                        title="Bỏ món này"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {recommendedItems.length === 0 && (
                  <div className="text-center py-8 text-gray-400">
                    <p className="text-sm">Bạn đã bỏ hết các món trong combo.</p>
                  </div>
                )}
              </div>

              {/* Bottom Actions */}
              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={handleAddAllToCart}
                  disabled={recommendedItems.length === 0}
                  className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 disabled:opacity-40 text-white font-extrabold text-base shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.99]"
                >
                  <Plus className="w-5 h-5" />
                  <span>Thêm tất cả vào giỏ 🛒 · {formatPrice(totalPrice)}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Đổi tiêu chí chọn món
                  </button>
                  <button
                    type="button"
                    onClick={generateRecommendation}
                    className="flex-1 py-2.5 px-4 rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Tạo combo ngẫu nhiên khác
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AIRecommender;

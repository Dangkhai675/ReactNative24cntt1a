import { roundVnd } from './restaurantSelectors.js';

/**
 * Single canonical pricing engine shared by Customer QROrderView and POSDashboard.
 * Supports:
 * - Item-level discounts (percent or fixed)
 * - Promotion types: 'percent' | 'fixed' | 'free_item' | 'bogo' (mua 1 tặng 1)
 * - Constraints: active, expiry date, maxUses/usedCount, minOrder, happy hour (startTime/endTime),
 *   member tiers, applicable categories, applicable item IDs
 * - Manual order-level discount (percent or fixed)
 * - Surcharge, service fee, VAT (priceIncludesVat aware), rounding, deposit deduction
 */

const parseHHMM = (hhmm = '') => {
  const [h, m] = String(hhmm).split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
};

export const getLineTotal = (item = {}) => {
  if (item.status === 'cancelled') return 0;
  const qty = Math.max(0, Number(item.quantity) || 0);
  const basePrice = Math.max(0, Number(item.price) || 0);
  const toppings = (item.toppings || []).reduce((sum, tp) => sum + Number(tp.price || 0), 0);
  return (basePrice + toppings) * qty;
};

export const getVietnamMinutesNow = (now = new Date()) => {
  const date = now instanceof Date ? now : new Date(now);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hh = Number(parts.find(p => p.type === 'hour')?.value || 0);
  const mm = Number(parts.find(p => p.type === 'minute')?.value || 0);
  return hh * 60 + mm;
};

export const getVietnamDateIso = (now = new Date()) => {
  const date = now instanceof Date ? now : new Date(now);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};

export const evaluatePromotionEligibility = (promo, { items = [], memberTier = null, now = new Date() } = {}) => {
  if (!promo) return { eligible: false, reason: 'Mã khuyến mãi không tồn tại.' };
  if (promo.active === false) return { eligible: false, reason: 'Chương trình khuyến mãi đang tạm ngưng.' };

  const today = getVietnamDateIso(now);
  if (promo.startDate && today < promo.startDate) {
    return { eligible: false, reason: `Chương trình bắt đầu từ ngày ${promo.startDate}.` };
  }
  if (promo.expiry && today > promo.expiry) {
    return { eligible: false, reason: `Mã ${promo.code} đã hết hạn (${promo.expiry}).` };
  }

  if (promo.maxUses != null && Number(promo.maxUses) > 0 && Number(promo.usedCount || 0) >= Number(promo.maxUses)) {
    return { eligible: false, reason: `Mã ${promo.code} đã hết lượt sử dụng.` };
  }

  // Happy hour window check
  if (promo.happyHourStart && promo.happyHourEnd) {
    const startMin = parseHHMM(promo.happyHourStart);
    const endMin = parseHHMM(promo.happyHourEnd);
    const nowMin = getVietnamMinutesNow(now);
    if (startMin !== null && endMin !== null) {
      const inRange = startMin <= endMin
        ? nowMin >= startMin && nowMin <= endMin
        : nowMin >= startMin || nowMin <= endMin;
      if (!inRange) {
        return { eligible: false, reason: `Chỉ áp dụng trong khung giờ ${promo.happyHourStart} - ${promo.happyHourEnd}.` };
      }
    }
  }

  // Member tier check
  if (Array.isArray(promo.memberTiers) && promo.memberTiers.length > 0) {
    if (!memberTier || !promo.memberTiers.includes(String(memberTier).toLowerCase())) {
      return { eligible: false, reason: `Chỉ áp dụng cho hạng thành viên: ${promo.memberTiers.join(', ')}.` };
    }
  }

  const activeItems = (items || []).filter(i => i.status !== 'cancelled');
  const fullSubtotal = activeItems.reduce((sum, i) => sum + getLineTotal(i), 0);
  if (promo.minOrder && fullSubtotal < Number(promo.minOrder)) {
    return {
      eligible: false,
      reason: `Đơn tối thiểu ${new Intl.NumberFormat('vi-VN').format(promo.minOrder)}đ.`,
    };
  }

  const eligibleItems = activeItems.filter(it => {
    const catOk = !Array.isArray(promo.applicableCategories) || promo.applicableCategories.length === 0
      || promo.applicableCategories.includes(it.category);
    const itemOk = !Array.isArray(promo.applicableItemIds) || promo.applicableItemIds.length === 0
      || promo.applicableItemIds.map(Number).includes(Number(it.itemId || it.id));
    return catOk && itemOk;
  });

  if (eligibleItems.length === 0) {
    return { eligible: false, reason: 'Không có món phù hợp với điều kiện khuyến mãi.' };
  }

  return { eligible: true, reason: '', eligibleItems, fullSubtotal };
};

export const computePromotionDiscount = (promo, context = {}) => {
  const check = evaluatePromotionEligibility(promo, context);
  if (!check.eligible) {
    return { discountAmount: 0, freeItems: [], eligible: false, reason: check.reason };
  }

  const eligibleSubtotal = check.eligibleItems.reduce((sum, i) => sum + getLineTotal(i), 0);
  const type = promo.type || 'percent';

  if (type === 'fixed') {
    const amt = Math.min(eligibleSubtotal, Math.max(0, Math.round(Number(promo.value) || 0)));
    return { discountAmount: amt, freeItems: [], eligible: true, reason: '' };
  }

  if (type === 'bogo') {
    // Mua 1 tặng 1: với mỗi 2 đơn vị cùng món phù hợp, miễn phí 1 đơn vị giá cơ bản
    let freeTotal = 0;
    const freeItems = [];
    check.eligibleItems.forEach(it => {
      const qty = Math.floor(Number(it.quantity || 0) / 2);
      if (qty > 0) {
        const unitDiscount = Number(it.price) || 0;
        freeTotal += unitDiscount * qty;
        freeItems.push({ name: it.name, qty, amount: unitDiscount * qty });
      }
    });
    return {
      discountAmount: freeTotal,
      freeItems,
      eligible: freeTotal > 0,
      reason: freeTotal > 0 ? '' : 'Mua tối thiểu 2 phần cùng món để nhận ưu đãi Mua 1 Tặng 1.',
    };
  }

  if (type === 'free_item') {
    const giftValue = Math.max(0, Number(promo.giftPrice ?? promo.value ?? 0));
    return {
      discountAmount: 0,
      freeItems: [{ name: promo.giftItemName || 'Món tặng kèm', qty: 1, amount: giftValue }],
      eligible: true,
      reason: '',
    };
  }

  // default: percent
  const pct = Math.max(0, Math.min(100, Number(promo.value) || 0));
  const raw = Math.round((eligibleSubtotal * pct) / 100);
  const capped = promo.maxDiscount ? Math.min(raw, Number(promo.maxDiscount)) : raw;
  return { discountAmount: capped, freeItems: [], eligible: true, reason: '' };
};

export const calculateOrderPricing = ({
  items = [],
  promotion = null,
  manualDiscountMode = 'percent', // 'percent' | 'fixed'
  manualDiscountValue = 0,
  surcharge = 0,
  depositCredit = 0,
  memberTier = null,
  settings = {},
  now = new Date(),
} = {}) => {
  const activeItems = (items || []).filter(i => i.status !== 'cancelled');
  const subtotal = activeItems.reduce((sum, i) => sum + getLineTotal(i), 0);

  // Per-item manual discounts
  const itemDiscountTotal = activeItems.reduce((sum, it) => {
    const line = getLineTotal(it);
    const pct = Math.max(0, Math.min(100, Number(it.itemDiscountPercent) || 0));
    const fixed = Math.max(0, Number(it.itemDiscountAmount) || 0);
    return sum + Math.min(line, Math.round((line * pct) / 100) + fixed);
  }, 0);

  // Promotion discount (evaluated from single source of truth)
  const promoResult = promotion
    ? computePromotionDiscount(promotion, { items: activeItems, memberTier, now })
    : { discountAmount: 0, freeItems: [], eligible: false, reason: '' };

  // Manual order-level discount (only when no promo or additive on remaining balance)
  const baseForManual = Math.max(0, subtotal - itemDiscountTotal - promoResult.discountAmount);
  const manualDiscountAmount = manualDiscountValue > 0
    ? (manualDiscountMode === 'fixed'
        ? Math.min(baseForManual, Math.max(0, Math.round(Number(manualDiscountValue) || 0)))
        : Math.round((baseForManual * Math.max(0, Math.min(100, Number(manualDiscountValue) || 0))) / 100))
    : 0;

  const totalDiscount = Math.min(subtotal, itemDiscountTotal + promoResult.discountAmount + manualDiscountAmount);
  const safeSurcharge = Math.max(0, Math.round(Number(surcharge) || 0));
  const discountedSubtotal = Math.max(0, subtotal - totalDiscount);

  const serviceFeePercent = Math.max(0, Number(settings.serviceFeePercent) || 0);
  const vatRate = Math.max(0, Number(settings.vatRate ?? 8));
  const serviceFee = Math.round((discountedSubtotal * serviceFeePercent) / 100);
  const taxableBase = discountedSubtotal + serviceFee + safeSurcharge;
  const vat = settings.priceIncludesVat
    ? 0
    : Math.round((taxableBase * vatRate) / 100);

  const totalBeforeRounding = taxableBase + vat;
  const roundingUnit = Math.max(1, Number(settings.roundingUnit) || 1000);
  const total = roundVnd(totalBeforeRounding, roundingUnit);
  const roundingAdjustment = total - totalBeforeRounding;

  const depositDeducted = Math.min(total, Math.max(0, Number(depositCredit) || 0));
  const amountDue = Math.max(0, total - depositDeducted);

  return {
    subtotal,
    itemDiscountTotal,
    promoDiscount: promoResult.discountAmount,
    promoEligible: promoResult.eligible,
    promoReason: promoResult.reason,
    freeItems: promoResult.freeItems,
    manualDiscountAmount,
    discountAmount: totalDiscount,
    surcharge: safeSurcharge,
    serviceFeePercent,
    serviceFee,
    vatRate,
    vat,
    totalBeforeRounding,
    roundingAdjustment,
    total,
    depositDeducted,
    amountDue,
  };
};

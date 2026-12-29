import React, { useEffect, useState } from 'react';
import { X, Star, MessageSquareHeart, ShieldCheck, Send, CheckCircle, ExternalLink } from 'lucide-react';

const QUICK_TAGS = [
  'Món ăn ngon, nóng hổi',
  'Lên món nhanh',
  'Nhân viên nhiệt tình',
  'Không gian sạch đẹp',
  'Cần cải thiện tốc độ phục vụ',
  'Món hơi mặn / cay hơn khẩu vị',
];

const CustomerReviewModal = ({
  isOpen,
  onClose,
  tableName,
  orderedItems = [],
  googleMapsUrl = '',
  onSubmitReview,
  darkMode = false,
  largeText = false,
}) => {
  const [foodRating, setFoodRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [itemRatings, setItemRatings] = useState({});
  const [selectedTags, setSelectedTags] = useState([]);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const uniqueItems = React.useMemo(() => {
    const map = new Map();
    (orderedItems || []).filter(i => i.status !== 'cancelled').forEach(it => {
      const key = it.itemId || it.name;
      if (!map.has(key)) map.set(key, { itemId: key, name: it.name });
    });
    return [...map.values()];
  }, [orderedItems]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const defaults = {};
    uniqueItems.forEach(it => {
      defaults[it.itemId] = 5;
    });
    setItemRatings(defaults);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = event => {
      if (event.key === 'Escape') handleClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleTag = (tag) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(x => x !== tag) : [...prev, tag]
    );
  };

  const itemValues = Object.values(itemRatings);
  const computedFoodRating = itemValues.length > 0
    ? Math.round((itemValues.reduce((s, v) => s + v, 0) / itemValues.length) * 10) / 10
    : foodRating;
  const averageOverall = (computedFoodRating + serviceRating) / 2;

  const handleSend = (e) => {
    e.preventDefault();
    onSubmitReview?.({
      foodRating: computedFoodRating,
      serviceRating,
      itemRatings: uniqueItems.map(it => ({
        itemId: it.itemId,
        name: it.name,
        rating: itemRatings[it.itemId] || 5,
      })),
      tags: selectedTags,
      comment,
      tableName,
    });
    setSubmitted(true);
  };

  const handleClose = () => {
    setSubmitted(false);
    setComment('');
    setSelectedTags([]);
    onClose?.();
  };

  const cardBg = darkMode ? 'bg-gray-900 text-gray-100 border-gray-700' : 'bg-white text-gray-900 border-gray-100';
  const subBg = darkMode ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-500';

  const renderStars = (val, setter, size = 'w-6 h-6') => (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" onClick={() => setter(n)} className="p-0.5 transition-transform hover:scale-110">
          <Star className={`${size} ${n <= val ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
        </button>
      ))}
      <span className="text-xs font-black text-amber-500 ml-1">{val}/5</span>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[rgba(31,27,22,0.5)] backdrop-blur-sm animate-fade-in p-0 md:p-4"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-review-title"
        tabIndex={-1}
        className={`w-full max-w-md rounded-t-[20px] md:rounded-3xl shadow-2xl border overflow-hidden flex flex-col max-h-[92dvh] md:max-h-[calc(100dvh-32px)] pb-[env(safe-area-inset-bottom)] animate-slide-up ${cardBg}`}
        onClick={e => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-4 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center">
              <MessageSquareHeart className="w-5 h-5" />
            </div>
            <div>
              <h3 id="customer-review-title" className={`font-black ${largeText ? 'text-lg' : 'text-base'}`}>Đánh Giá & Góp Ý Riêng</h3>
              <p className="text-[11px] text-amber-100 font-semibold">Gửi trực tiếp tới Quản lý nhà hàng ({tableName})</p>
            </div>
          </div>
          <button onClick={handleClose} aria-label="Đóng" className="w-11 h-11 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="p-6 text-center space-y-4 overflow-y-auto">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle className="w-9 h-9" />
            </div>
            <div>
              <h4 className="font-black text-lg">Cảm ơn đánh giá của quý khách!</h4>
              <p className={`text-xs mt-1 ${textMuted}`}>
                Góp ý của bạn đã được chuyển riêng tư tới Quản lý để phục vụ tốt hơn trong những lần tới.
              </p>
            </div>

            {averageOverall >= 4 && googleMapsUrl && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-left space-y-2">
                <p className="text-xs font-black text-blue-900">
                  ⭐ Rất vui vì bạn hài lòng ({averageOverall.toFixed(1)}/5 sao)!
                </p>
                <p className="text-[11px] text-blue-800">
                  Nếu có thể, hãy chia sẻ đánh giá lên Google Maps để giúp nhiều thực khách biết tới Vị Ngon nhé.
                </p>
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-black text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Đánh giá trên Google Maps
                </a>
              </div>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="w-full py-3 rounded-xl bg-orange-500 text-white font-black text-xs btn-press"
            >
              Đóng cửa sổ
            </button>
          </div>
        ) : (
          <form onSubmit={handleSend} className="p-5 space-y-4 overflow-y-auto">
            <div className={`rounded-2xl p-3.5 border space-y-3 ${subBg}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-black">🙋 Dịch vụ & Phục vụ:</span>
                {renderStars(serviceRating, setServiceRating)}
              </div>
              {uniqueItems.length === 0 ? (
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black">🍽️ Chất lượng món ăn:</span>
                  {renderStars(foodRating, setFoodRating)}
                </div>
              ) : (
                <div className="space-y-2 pt-2 border-t border-gray-200/40">
                  <p className="text-[11px] font-black text-orange-600">🍽️ Đánh giá từng món đã gọi:</p>
                  {uniqueItems.map(it => (
                    <div key={it.itemId} className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate flex-1">{it.name}</span>
                      {renderStars(itemRatings[it.itemId] || 5, (val) => setItemRatings(prev => ({ ...prev, [it.itemId]: val })), 'w-4 h-4')}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className={`text-xs font-bold block mb-2 ${textMuted}`}>Chọn nhanh cảm nhận của bạn:</label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TAGS.map(tag => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                        active
                          ? 'bg-orange-500 text-white border-orange-500'
                          : darkMode
                          ? 'bg-gray-800 border-gray-700 text-gray-300'
                          : 'bg-gray-50 border-gray-200 text-gray-600'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className={`text-xs font-bold block mb-1.5 ${textMuted}`}>Góp ý chi tiết gửi riêng cho Quản lý:</label>
              <textarea
                rows={3}
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="Chia sẻ trải nghiệm hoặc điều bạn muốn quán cải thiện..."
                className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs outline-none resize-none focus:border-orange-500 ${darkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
              />
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 font-semibold">
              <ShieldCheck className="w-4 h-4 flex-shrink-0" />
              <span>Nội dung chỉ gửi nội bộ tới Quản lý nhà hàng, không công khai.</span>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-white font-black text-xs shadow-lg flex items-center justify-center gap-2 btn-press"
            >
              <Send className="w-4 h-4" />
              <span>Gửi đánh giá tới Quản lý</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default CustomerReviewModal;

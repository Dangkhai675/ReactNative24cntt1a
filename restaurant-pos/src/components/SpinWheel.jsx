import React, { useState, useRef, useEffect } from 'react';
import { Gift, Star, X, Sparkles } from 'lucide-react';

const DEFAULT_PRIZES = [
  { id: 1, label: 'Giảm 10%', color: '#FF6B35', type: 'discount', value: 10 },
  { id: 2, label: 'Tráng miệng', color: '#06D6A0', type: 'dessert', value: 'free_dessert' },
  { id: 3, label: 'Chúc may mắn', color: '#6C757D', type: 'nothing', value: 0 },
  { id: 4, label: 'Voucher 50k', color: '#118AB2', type: 'voucher', value: 50000 },
  { id: 5, label: 'Giảm 20%', color: '#FFD166', type: 'discount', value: 20 },
  { id: 6, label: 'Tráng miệng', color: '#E63946', type: 'dessert', value: 'free_dessert' },
  { id: 7, label: 'Voucher 50k', color: '#8338EC', type: 'voucher', value: 50000 },
  { id: 8, label: 'Giảm 5%', color: '#4ECDC4', type: 'discount', value: 5 },
];

export const SpinWheel = ({ onClose, onWin, prizes, alreadySpun = false, lockedPrize = null }) => {
  const prizeList = prizes && prizes.length > 0 ? prizes : DEFAULT_PRIZES;
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState(null);
  const [rotation, setRotation] = useState(0);
  const [hasSpun, setHasSpun] = useState(Boolean(alreadySpun));
  const [pendingPrize, setPendingPrize] = useState(null);

  useEffect(() => {
    if (alreadySpun) setHasSpun(true);
  }, [alreadySpun]);

  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const numSlices = prizeList.length;
  const sliceAngle = 360 / numSlices;
  const radius = 175;
  const center = 200;

  // Generate SVG slice paths
  const createSlicePath = (index) => {
    // 0 deg in wheel local coords is 12 o'clock (-90 deg in Cartesian SVG)
    const startAngle = -90 + index * sliceAngle;
    const endAngle = -90 + (index + 1) * sliceAngle;
    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;

    const x1 = center + radius * Math.cos(startRad);
    const y1 = center + radius * Math.sin(startRad);
    const x2 = center + radius * Math.cos(endRad);
    const y2 = center + radius * Math.sin(endRad);

    const largeArc = sliceAngle > 180 ? 1 : 0;
    return `M ${center} ${center} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
  };

  const handleSpin = () => {
    if (spinning || hasSpun) return;

    // Pick random prize
    const targetIndex = Math.floor(Math.random() * numSlices);
    const winPrize = prizeList[targetIndex];
    setPendingPrize(winPrize);

    // Number of full spins (5 to 7 turns)
    const extraTurns = (5 + Math.floor(Math.random() * 3)) * 360;

    // Center angle of target segment relative to 12 o'clock
    const targetSliceCenter = (targetIndex + 0.5) * sliceAngle;

    // Jitter within slice to feel organic (+- 30% of half slice)
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.4);

    // Current angle normalized
    const currentNorm = rotation % 360;
    const neededAngle = (360 - targetSliceCenter - currentNorm + 720) % 360;

    const nextRotation = rotation + extraTurns + neededAngle + jitter;

    setSpinning(true);
    setRotation(nextRotation);

    // Settle after 3 seconds + small buffer
    timerRef.current = setTimeout(() => {
      setSpinning(false);
      setHasSpun(true);
      setResult(winPrize);

      if (winPrize.type !== 'nothing') {
        if (typeof onWin === 'function') {
          onWin(winPrize);
        }
      }
    }, 3200);
  };

  const getPrizeHeadline = (prize) => {
    if (!prize) return '';
    switch (prize.type) {
      case 'dessert':
        return 'Bạn trúng 1 Tráng miệng MIỄN PHÍ! 🎉';
      case 'discount':
        return `Giảm ${prize.value}% tổng bill!`;
      case 'voucher':
        return 'Voucher 50k lần sau!';
      case 'nothing':
      default:
        return 'Chúc bạn may mắn lần sau! 😅';
    }
  };

  const getPrizeDescription = (prize) => {
    if (!prize) return '';
    switch (prize.type) {
      case 'dessert':
        return 'Phần tráng miệng thơm ngon đã được thêm vào ưu đãi bàn của bạn!';
      case 'discount':
        return `Ưu đãi giảm ${prize.value}% áp dụng trực tiếp khi thanh toán hóa đơn hôm nay.`;
      case 'voucher':
        return 'Mã voucher 50.000đ áp dụng cho lần ghé thăm tiếp theo tại nhà hàng!';
      case 'nothing':
      default:
        return 'Đừng buồn nhé! Bạn vẫn tích điểm thành viên và nhận nhiều ưu đãi khác.';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg bg-gradient-to-b from-gray-900 via-gray-900 to-black text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-white/10 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glow ambient background effects */}
        <div className="absolute -top-24 -left-24 w-60 h-60 bg-orange-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-60 h-60 bg-amber-400/20 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-white flex items-center justify-center transition-all duration-200"
          title="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Title */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-orange-500/30 to-amber-500/30 border border-orange-500/30 text-orange-300 text-xs font-semibold mb-2 uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            Vòng Quay May Mắn
            <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center justify-center gap-2">
            <Gift className="w-6 h-6 text-orange-400" />
            Quay Là Trúng Quà
          </h2>
          <p className="text-xs sm:text-sm text-gray-400 mt-1">
            Mỗi bàn được tặng 1 lượt quay may mắn trong ngày!
          </p>
        </div>

        {/* Wheel Container */}
        <div className="relative mx-auto my-4 w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center">
          {/* Wheel Pointer at top */}
          <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none filter drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)]">
            <div className="w-8 h-10 relative">
              <svg viewBox="0 0 32 40" className="w-full h-full">
                <polygon points="16,40 2,6 30,6" fill="#DC2626" stroke="#FEF08A" strokeWidth="2.5" />
                <circle cx="16" cy="12" r="5" fill="#FEF08A" />
              </svg>
            </div>
          </div>

          {/* Golden Outer Ring */}
          <div className="absolute inset-0 rounded-full p-2 bg-gradient-to-tr from-amber-600 via-yellow-400 to-amber-700 shadow-[0_0_35px_rgba(245,158,11,0.4)]">
            <div className="w-full h-full rounded-full bg-gray-900 p-1 relative flex items-center justify-center">
              {/* Outer decorative LEDs */}
              {Array.from({ length: 16 }).map((_, i) => {
                const angle = (i * 360) / 16;
                const rad = (angle * Math.PI) / 180;
                const r = 48; // percentage from center
                const x = 50 + r * Math.cos(rad);
                const y = 50 + r * Math.sin(rad);
                return (
                  <span
                    key={i}
                    className={`absolute w-2 h-2 rounded-full -translate-x-1/2 -translate-y-1/2 transition-colors duration-300 ${
                      spinning
                        ? i % 2 === 0
                          ? 'bg-yellow-300 shadow-[0_0_6px_#fde047]'
                          : 'bg-white shadow-[0_0_6px_#fff]'
                        : i % 2 === 0
                        ? 'bg-amber-400'
                        : 'bg-orange-500'
                    }`}
                    style={{ left: `${x}%`, top: `${y}%` }}
                  />
                );
              })}

              {/* The Spinning SVG Wheel */}
              <div
                className="w-full h-full rounded-full overflow-hidden transition-transform"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transitionDuration: spinning ? '3000ms' : '0ms',
                  transitionTimingFunction: 'cubic-bezier(0.15, 0.9, 0.2, 1.0)',
                }}
              >
                <svg viewBox="0 0 400 400" className="w-full h-full">
                  <defs>
                    <filter id="segmentShadow" x="-20%" y="-20%" width="140%" height="140%">
                      <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="#000" floodOpacity="0.4" />
                    </filter>
                  </defs>

                  <g id="slices">
                    {prizeList.map((prize, idx) => {
                      const midAngle = -90 + (idx + 0.5) * sliceAngle;
                      return (
                        <g key={prize.id || idx}>
                          <path
                            d={createSlicePath(idx)}
                            fill={prize.color}
                            stroke="#1E1E24"
                            strokeWidth="2.5"
                          />
                          {/* Radial text label */}
                          <g transform={`rotate(${midAngle + 90} ${center} ${center})`}>
                            <text
                              x={center}
                              y={center - radius * 0.62}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill="#FFFFFF"
                              fontSize={prizeList.length > 8 ? '11' : '13'}
                              fontWeight="800"
                              style={{
                                textShadow: '0 1px 3px rgba(0,0,0,0.8), 0 2px 6px rgba(0,0,0,0.6)',
                                letterSpacing: '0.3px',
                              }}
                            >
                              {prize.label}
                            </text>
                          </g>
                        </g>
                      );
                    })}
                  </g>
                </svg>
              </div>

              {/* Center Hub & Spin Button */}
              <button
                onClick={handleSpin}
                disabled={spinning || hasSpun}
                className={`absolute z-20 w-16 h-16 sm:w-20 sm:h-20 rounded-full flex flex-col items-center justify-center font-black transition-transform duration-200 shadow-2xl border-4 ${
                  hasSpun
                    ? 'bg-gray-700 border-gray-600 text-gray-400 cursor-not-allowed'
                    : spinning
                    ? 'bg-amber-500 border-yellow-300 text-white cursor-wait animate-pulse'
                    : 'bg-gradient-to-br from-orange-500 via-amber-500 to-yellow-500 border-yellow-200 text-white hover:scale-105 active:scale-95 cursor-pointer shadow-[0_0_20px_rgba(245,158,11,0.6)]'
                }`}
                title={hasSpun ? 'Đã quay lượt hôm nay' : 'Nhấn để quay'}
              >
                {spinning ? (
                  <span className="text-xs uppercase tracking-wider font-extrabold">Đang quay</span>
                ) : hasSpun ? (
                  <span className="text-[10px] uppercase font-bold text-center leading-tight">Đã quay</span>
                ) : (
                  <>
                    <Star className="w-5 h-5 fill-yellow-200 text-yellow-200 mb-0.5" />
                    <span className="text-xs sm:text-sm font-black uppercase tracking-wider leading-none">QUAY</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Action Button & Status Bar */}
        <div className="mt-6 text-center">
          <button
            onClick={handleSpin}
            disabled={spinning || hasSpun}
            className={`w-full py-3.5 px-6 rounded-2xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-all duration-200 shadow-lg ${
              hasSpun
                ? 'bg-gray-800 text-gray-500 border border-gray-700 cursor-not-allowed'
                : spinning
                ? 'bg-amber-600 text-white cursor-wait'
                : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white active:scale-[0.99] shadow-orange-500/25'
            }`}
          >
            {hasSpun ? (
              lockedPrize ? `Đã quay phiên này: ${lockedPrize.label}` : 'Bạn đã sử dụng hết lượt quay phiên bàn này'
            ) : spinning ? (
              <>
                <Sparkles className="w-5 h-5 animate-spin" />
                Vòng quay đang quay...
              </>
            ) : (
              <>
                <Gift className="w-5 h-5" />
                Nhấn Để Quay Thưởng Ngay
              </>
            )}
          </button>
          <p className="text-[11px] text-gray-400 mt-2">
            * Phần quà sẽ được nhân viên đối soát và áp dụng vào bàn của bạn.
          </p>
        </div>

        {/* Celebratory Result Modal */}
        {result && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in"
            onClick={() => setResult(null)}
          >
            {/* CSS Confetti Effect Overlay */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {Array.from({ length: 36 }).map((_, i) => {
                const colors = ['#FF6B35', '#FFD166', '#06D6A0', '#118AB2', '#E63946', '#8338EC', '#FFBE0B', '#F72585'];
                const left = `${(i * 100) / 36 + Math.random() * 2}%`;
                const delay = `${(i * 0.08).toFixed(2)}s`;
                const duration = `${2.5 + (i % 4) * 0.5}s`;
                const bg = colors[i % colors.length];
                const size = 6 + (i % 4) * 3;
                return (
                  <span
                    key={i}
                    className="absolute top-0 rounded-sm"
                    style={{
                      left,
                      width: `${size}px`,
                      height: `${size * 1.5}px`,
                      backgroundColor: bg,
                      animation: `confettiFall ${duration} ease-out ${delay} infinite`,
                      transform: `rotate(${i * 25}deg)`,
                      opacity: 0.9,
                    }}
                  />
                );
              })}
            </div>

            {/* Modal Card */}
            <div
              className="relative w-full max-w-sm bg-gradient-to-b from-gray-900 to-gray-950 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border-2 border-amber-400/50 text-center animate-slide-up"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Badge Icon */}
              <div className="w-20 h-20 mx-auto -mt-12 rounded-3xl bg-gradient-to-tr from-amber-500 to-yellow-300 p-1 shadow-2xl shadow-amber-500/50 flex items-center justify-center">
                <div className="w-full h-full bg-gray-900 rounded-[22px] flex items-center justify-center">
                  {result.type === 'nothing' ? (
                    <span className="text-3xl">😅</span>
                  ) : (
                    <Sparkles className="w-10 h-10 text-amber-300 animate-bounce" />
                  )}
                </div>
              </div>

              {/* Title & Headline */}
              <div className="mt-4 mb-2">
                <span className="text-xs uppercase tracking-widest text-amber-400 font-bold">
                  {result.type === 'nothing' ? 'Cảm Ơn Quý Khách' : 'Chúc Mừng Bạn!'}
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-white mt-1 leading-snug">
                  {getPrizeHeadline(result)}
                </h3>
              </div>

              {/* Description */}
              <p className="text-xs sm:text-sm text-gray-300 px-2 py-2 mb-6 bg-white/5 rounded-2xl border border-white/5">
                {getPrizeDescription(result)}
              </p>

              {/* Buttons */}
              <div className="space-y-2">
                <button
                  onClick={() => {
                    setResult(null);
                    onClose?.();
                  }}
                  className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-sm shadow-lg shadow-orange-500/25 active:scale-95 transition-all"
                >
                  {result.type === 'nothing' ? 'Quay Lại Bàn Ăn' : 'Nhận Thưởng Ngay 🎉'}
                </button>
                <button
                  onClick={() => setResult(null)}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-gray-400 hover:text-white transition-colors"
                >
                  Xem lại vòng quay
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Global Inline Confetti Keyframes */}
      <style>{`
        @keyframes confettiFall {
          0% {
            transform: translateY(-20px) rotate(0deg) scale(1);
            opacity: 1;
          }
          100% {
            transform: translateY(105vh) rotate(720deg) scale(0.6);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
};

export default SpinWheel;

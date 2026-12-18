import React, { useState } from 'react';
import { Lock, X, ShieldAlert } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';

const ManagerPinModal = ({ isOpen, title = 'Yêu cầu mã PIN Quản lý', subtitle = 'Hành động này cần xác thực quyền Quản lý', onClose, onVerified }) => {
  const { verifyManagerPin, addToast } = useRestaurant();
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (verifyManagerPin(pin)) {
      setPin('');
      setErr('');
      onVerified?.();
      onClose?.();
    } else {
      setErr('Mã PIN Quản lý không chính xác! (Gợi ý demo: 1234)');
      addToast('❌ Sai mã PIN Quản lý!', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-3xl p-6 max-w-xs w-full shadow-2xl text-dark-900 animate-scale-up" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <h3 className="font-black text-sm">{title}</h3>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-gray-500 mb-3">{subtitle}</p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={e => { setPin(e.target.value); setErr(''); }}
              placeholder="Nhập PIN Quản lý (1234)"
              className="w-full pl-9 pr-3 py-2.5 border-2 border-gray-200 rounded-xl text-sm font-mono font-bold outline-none focus:border-orange-500"
            />
          </div>
          {err && <p className="text-[11px] text-red-600 font-bold">{err}</p>}
          <button type="submit" className="w-full py-2.5 rounded-xl bg-dark-900 hover:bg-black text-white font-black text-xs btn-press">
            Xác nhận PIN Quản lý
          </button>
        </form>
      </div>
    </div>
  );
};

export default ManagerPinModal;

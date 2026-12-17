import React, { useState } from 'react';
import { Settings, X, Save, Building, Phone, MapPin, Wifi, CreditCard, ShieldCheck } from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';

const SettingsModal = ({ isOpen, onClose }) => {
  const { restaurantInfo, updateRestaurantInfo } = useRestaurant();
  const [form, setForm] = useState({ ...restaurantInfo });

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    updateRestaurantInfo(form);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div 
        className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl animate-scale-up"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-dark-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary-500/20 border border-primary-500/40 flex items-center justify-center text-primary-400">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base">CÀI ĐẶT NHÀ HÀNG & VIETQR</h3>
              <p className="text-xs text-gray-300">Thông tin hiển thị trên bill, mã QR bàn và cổng thanh toán</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-all">
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Thông tin nhà hàng */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-primary-600 flex items-center gap-1.5">
              <Building className="w-4 h-4" /> 1. Thông tin chung nhà hàng
            </h4>

            <div>
              <label className="text-xs font-bold text-gray-600 block mb-1">Tên nhà hàng:</label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-bold text-dark-900 focus:outline-none focus:border-primary-500"
                required
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-600 block mb-1">Khẩu hiệu / Slogan:</label>
              <input
                type="text"
                value={form.slogan}
                onChange={e => setForm({ ...form, slogan: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-medium text-dark-900 focus:outline-none focus:border-primary-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-600 block mb-1">Hotline:</label>
                <input
                  type="text"
                  value={form.hotline}
                  onChange={e => setForm({ ...form, hotline: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-bold text-dark-900 focus:outline-none focus:border-primary-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-600 block mb-1">Địa chỉ:</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={e => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-medium text-dark-900 focus:outline-none focus:border-primary-500"
                />
              </div>
            </div>
          </div>

          {/* Wifi */}
          <div className="space-y-3 pt-3 border-t border-gray-100">
            <h4 className="text-xs font-black uppercase tracking-wider text-emerald-600 flex items-center gap-1.5">
              <Wifi className="w-4 h-4" /> 2. Wifi phục vụ khách tại bàn
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-600 block mb-1">Tên mạng Wifi (SSID):</label>
                <input
                  type="text"
                  value={form.wifiSsid}
                  onChange={e => setForm({ ...form, wifiSsid: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-medium text-dark-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-600 block mb-1">Mật khẩu Wifi:</label>
                <input
                  type="text"
                  value={form.wifiPass}
                  onChange={e => setForm({ ...form, wifiPass: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-mono font-bold text-dark-900 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Cấu hình VietQR */}
          <div className="space-y-3 pt-3 border-t border-gray-100">
            <h4 className="text-xs font-black uppercase tracking-wider text-blue-600 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4" /> 3. Tài khoản nhận tiền VietQR động
            </h4>

            <div>
              <label className="text-xs font-bold text-gray-600 block mb-1">Ngân hàng:</label>
              <input
                type="text"
                value={form.bank}
                onChange={e => setForm({ ...form, bank: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-bold text-dark-900 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-600 block mb-1">Số tài khoản:</label>
                <input
                  type="text"
                  value={form.accountNumber}
                  onChange={e => setForm({ ...form, accountNumber: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-mono font-black text-dark-900 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-600 block mb-1">Tên chủ tài khoản:</label>
                <input
                  type="text"
                  value={form.accountName}
                  onChange={e => setForm({ ...form, accountName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-bold text-dark-900 focus:outline-none"
                  required
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-gray-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 btn-press"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-black bg-primary-500 hover:bg-primary-600 text-white shadow-lg shadow-primary-500/20 btn-press flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" /> Lưu cấu hình
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SettingsModal;

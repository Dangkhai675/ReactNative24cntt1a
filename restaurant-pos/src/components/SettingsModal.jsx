import React, { useState } from 'react';
import { Settings, X, Save, Building, Phone, MapPin, Wifi, CreditCard, ShieldCheck } from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import Modal from './ui/Modal';
import Button from './ui/Button';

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
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Cài đặt nhà hàng & VietQR"
      description="Thông tin hiển thị trên hóa đơn, mã QR bàn và cổng thanh toán."
      width="640px"
      className="animate-scale-up"
      footer={(
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Hủy</Button>
          <Button type="submit" form="restaurant-settings-form">
            <Save className="w-4 h-4" /> Lưu cấu hình
          </Button>
        </div>
      )}
    >
        <form id="restaurant-settings-form" onSubmit={handleSubmit} className="space-y-4">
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

        </form>
    </Modal>
  );
};

export default SettingsModal;

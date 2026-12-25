import React, { useEffect, useState } from 'react';
import { Settings, X, Save, Building, Phone, MapPin, Wifi, CreditCard, ShieldCheck } from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import Modal, { useModalPresence } from './ui/Modal';
import Button from './ui/Button';

const SettingsModal = ({ isOpen, onClose }) => {
  const { restaurantInfo, updateRestaurantInfo, settings, updateSettings, loadSampleData } = useRestaurant();
  const isPresent = useModalPresence(isOpen);
  const [form, setForm] = useState({ ...restaurantInfo });
  const [settingsForm, setSettingsForm] = useState({ ...settings });
  const [reduceMotion, setReduceMotion] = useState(() => {
    try {
      return localStorage.getItem('restaurant-pos:reduce-motion') === 'true';
    } catch (error) {
      console.warn('Could not load motion preference.', error);
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
    try {
      localStorage.setItem('restaurant-pos:reduce-motion', String(reduceMotion));
    } catch (error) {
      console.warn('Could not save motion preference.', error);
    }
  }, [reduceMotion]);

  if (!isPresent) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    updateRestaurantInfo(form);
    updateSettings({
      ...settingsForm,
      vatRate: Number(settingsForm.vatRate),
      serviceFeePercent: Number(settingsForm.serviceFeePercent),
      roundingUnit: Number(settingsForm.roundingUnit),
      maxItemQuantity: Number(settingsForm.maxItemQuantity),
      maxOrdersPerTenMinutes: Number(settingsForm.maxOrdersPerTenMinutes),
      maxNoteLength: Number(settingsForm.maxNoteLength),
      qrTokenTtlHours: Number(settingsForm.qrTokenTtlHours),
    });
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

          <label className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 px-3 py-3 text-sm font-bold text-gray-700">
            <span>Giảm hiệu ứng chuyển động</span>
            <input
              type="checkbox"
              checked={reduceMotion}
              onChange={event => setReduceMotion(event.target.checked)}
              className="h-5 w-5 accent-orange-600"
            />
          </label>

          <div className="space-y-3 border-t border-gray-100 pt-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-orange-700">4. Thuế, phí và giới hạn đơn</h4>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-gray-600">VAT (%)
                <input type="number" min="0" max="100" step="0.1" value={settingsForm.vatRate}
                  onChange={event => setSettingsForm(current => ({ ...current, vatRate: event.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Phí phục vụ (%)
                <input type="number" min="0" max="100" step="0.1" value={settingsForm.serviceFeePercent}
                  onChange={event => setSettingsForm(current => ({ ...current, serviceFeePercent: event.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Làm tròn đến
                <select value={settingsForm.roundingUnit} onChange={event => setSettingsForm(current => ({ ...current, roundingUnit: event.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900">
                  <option value="100">100đ</option>
                  <option value="1000">1.000đ</option>
                </select>
              </label>
              <label className="text-xs font-bold text-gray-600">Tối đa số lượng/món
                <input type="number" min="1" value={settingsForm.maxItemQuantity}
                  onChange={event => setSettingsForm(current => ({ ...current, maxItemQuantity: event.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Tối đa đợt gọi/10 phút
                <input type="number" min="1" value={settingsForm.maxOrdersPerTenMinutes}
                  onChange={event => setSettingsForm(current => ({ ...current, maxOrdersPerTenMinutes: event.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Giới hạn ghi chú (ký tự)
                <input type="number" min="1" max="200" value={settingsForm.maxNoteLength}
                  onChange={event => setSettingsForm(current => ({ ...current, maxNoteLength: event.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Hạn QR phiên (giờ)
                <input type="number" min="1" value={settingsForm.qrTokenTtlHours}
                  onChange={event => setSettingsForm(current => ({ ...current, qrTokenTtlHours: event.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
            </div>
            <label className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 px-3 py-3 text-xs font-bold text-gray-700">
              <span>Đơn đầu tiên cần nhân viên xác nhận</span>
              <input type="checkbox" checked={Boolean(settingsForm.requireFirstOrderApproval)}
                onChange={event => setSettingsForm(current => ({ ...current, requireFirstOrderApproval: event.target.checked }))}
                className="h-5 w-5 accent-orange-600" />
            </label>
            <button type="button" onClick={() => {
              if (window.confirm('Nạp dữ liệu mẫu sẽ thay thế dữ liệu POS hiện tại trên thiết bị này. Tiếp tục?')) {
                loadSampleData();
              }
            }} className="min-h-11 w-full rounded-xl border border-orange-200 bg-orange-50 px-4 text-sm font-black text-orange-800">
              Nạp dữ liệu mẫu
            </button>
          </div>

        </form>
    </Modal>
  );
};

export default SettingsModal;

import React, { useEffect, useState } from 'react';
import { Settings, X, Save, Building, Phone, MapPin, Wifi, CreditCard, ShieldCheck, Calendar, Plus, Trash2 } from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { normalizeBookingConfig } from '../utils/bookingEngine';
import Modal, { useModalPresence } from './ui/Modal';
import Button from './ui/Button';

const SettingsModal = ({ isOpen, onClose }) => {
  const { restaurantInfo, updateRestaurantInfo, settings, updateSettings, loadSampleData } = useRestaurant();
  const isPresent = useModalPresence(isOpen);
  const [form, setForm] = useState({ ...restaurantInfo });
  const [settingsForm, setSettingsForm] = useState({ ...settings });
  const [bookingForm, setBookingForm] = useState(() => normalizeBookingConfig(settings));
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayLabel, setHolidayLabel] = useState('');
  const [reduceMotion, setReduceMotion] = useState(() => {
    try {
      return localStorage.getItem('restaurant-pos:reduce-motion') === 'true';
    } catch (error) {
      console.warn('Could not load motion preference.', error);
      return false;
    }
  });

  useEffect(() => {
    if (isOpen) {
      setForm({ ...restaurantInfo });
      setSettingsForm({ ...settings });
      setBookingForm(normalizeBookingConfig(settings));
    }
  }, [isOpen, restaurantInfo, settings]);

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
      customerCancelMinutes: Number(settingsForm.customerCancelMinutes || 2),
      groupOrderSubmitMode: settingsForm.groupOrderSubmitMode || 'anyone',
      priceIncludesVat: Boolean(settingsForm.priceIncludesVat),
      bookingConfig: {
        ...bookingForm,
        slotIntervalMinutes: Number(bookingForm.slotIntervalMinutes) || 30,
        minAdvanceMinutes: Number(bookingForm.minAdvanceMinutes ?? 120),
        maxAdvanceDays: Number(bookingForm.maxAdvanceDays || 30),
        tableDurationMinutes: Number(bookingForm.tableDurationMinutes || 90),
        gracePeriodMinutes: Number(bookingForm.gracePeriodMinutes ?? 15),
        holdMinutes: Number(bookingForm.holdMinutes || 10),
        noShowWarningThreshold: Number(bookingForm.noShowWarningThreshold || 2),
        depositRules: {
          vipAmount: Number(bookingForm.depositRules?.vipAmount || 0),
          groupMinGuests: Number(bookingForm.depositRules?.groupMinGuests || 5),
          groupAmount: Number(bookingForm.depositRules?.groupAmount || 0),
          preOrderPercent: Number(bookingForm.depositRules?.preOrderPercent || 0),
        },
        cancelPolicy: {
          freeCancelHours: Number(bookingForm.cancelPolicy?.freeCancelHours ?? 2),
          refundPercentBefore: Number(bookingForm.cancelPolicy?.refundPercentBefore ?? 100),
          refundPercentAfter: Number(bookingForm.cancelPolicy?.refundPercentAfter ?? 0),
        },
      },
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
            <div>
              <label className="text-xs font-bold text-gray-600 block mb-1">Link Google Maps (chỉ đường & đánh giá 4–5 sao):</label>
              <input
                type="url"
                value={form.googleMapsUrl || ''}
                onChange={e => setForm({ ...form, googleMapsUrl: e.target.value })}
                placeholder="https://maps.google.com/?q=..."
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-medium text-dark-900 focus:outline-none focus:border-primary-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-600 block mb-1">Hướng dẫn đỗ xe (hiển thị trên thẻ đặt bàn):</label>
              <textarea
                rows={2}
                value={form.parkingGuide || ''}
                onChange={e => setForm({ ...form, parkingGuide: e.target.value })}
                placeholder="VD: Miễn phí gửi xe máy hầm B1, ô tô gửi bãi đối diện..."
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-medium text-dark-900 focus:outline-none focus:border-primary-500"
              />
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
              <label className="text-xs font-bold text-gray-600">Khách tự hủy món trong (phút)
                <input type="number" min="1" max="30" value={settingsForm.customerCancelMinutes ?? 2}
                  onChange={event => setSettingsForm(current => ({ ...current, customerCancelMinutes: event.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600 col-span-2">Quyền gửi đơn gọi món nhóm
                <select value={settingsForm.groupOrderSubmitMode || 'anyone'}
                  onChange={event => setSettingsForm(current => ({ ...current, groupOrderSubmitMode: event.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900">
                  <option value="anyone">Ai trong bàn cũng gửi đơn được</option>
                  <option value="host_only">Chỉ người chủ bàn mới được gửi đơn</option>
                </select>
              </label>
            </div>
            <label className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 px-3 py-3 text-xs font-bold text-gray-700">
              <span>Giá thực đơn đã bao gồm VAT</span>
              <input type="checkbox" checked={Boolean(settingsForm.priceIncludesVat)}
                onChange={event => setSettingsForm(current => ({ ...current, priceIncludesVat: event.target.checked }))}
                className="h-5 w-5 accent-orange-600" />
            </label>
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

          {/* 5. Quy tắc đặt bàn, Giờ mở cửa & Chính sách cọc */}
          <div className="space-y-4 border-t border-gray-100 pt-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
              <Calendar className="w-4 h-4" /> 5. Quy tắc đặt bàn, Giờ mở cửa & Tiền cọc
            </h4>

            {/* Giờ mở cửa theo ngày trong tuần */}
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3 space-y-2">
              <p className="text-xs font-bold text-gray-700">Giờ mở cửa theo ngày trong tuần:</p>
              <div className="space-y-1.5">
                {[1, 2, 3, 4, 5, 6, 0].map(dayKey => {
                  const row = bookingForm.openingHours[dayKey] || { label: '', openTime: '10:00', closeTime: '22:00', closed: false };
                  return (
                    <div key={dayKey} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <span className="col-span-3 font-bold text-gray-800">{row.label}</span>
                      <input
                        type="time"
                        disabled={row.closed}
                        value={row.openTime}
                        onChange={e => setBookingForm(prev => ({
                          ...prev,
                          openingHours: { ...prev.openingHours, [dayKey]: { ...row, openTime: e.target.value } },
                        }))}
                        className="col-span-3 rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs disabled:opacity-40"
                      />
                      <input
                        type="time"
                        disabled={row.closed}
                        value={row.closeTime}
                        onChange={e => setBookingForm(prev => ({
                          ...prev,
                          openingHours: { ...prev.openingHours, [dayKey]: { ...row, closeTime: e.target.value } },
                        }))}
                        className="col-span-3 rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs disabled:opacity-40"
                      />
                      <label className="col-span-3 flex items-center justify-end gap-1 font-semibold text-gray-600">
                        <input
                          type="checkbox"
                          checked={Boolean(row.closed)}
                          onChange={e => setBookingForm(prev => ({
                            ...prev,
                            openingHours: { ...prev.openingHours, [dayKey]: { ...row, closed: e.target.checked } },
                          }))}
                          className="accent-red-600"
                        />
                        Nghỉ
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Ca trưa / Ca tối */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 space-y-1.5">
                <p className="font-bold text-gray-700">Ca trưa (nhận khách)</p>
                <div className="flex items-center gap-1.5">
                  <input type="time" value={bookingForm.lunchShift.start}
                    onChange={e => setBookingForm(prev => ({ ...prev, lunchShift: { ...prev.lunchShift, start: e.target.value } }))}
                    className="flex-1 rounded-lg border border-gray-200 bg-white px-2 py-1" />
                  <span>-</span>
                  <input type="time" value={bookingForm.lunchShift.end}
                    onChange={e => setBookingForm(prev => ({ ...prev, lunchShift: { ...prev.lunchShift, end: e.target.value } }))}
                    className="flex-1 rounded-lg border border-gray-200 bg-white px-2 py-1" />
                </div>
              </div>
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 space-y-1.5">
                <p className="font-bold text-gray-700">Ca tối (nhận khách)</p>
                <div className="flex items-center gap-1.5">
                  <input type="time" value={bookingForm.dinnerShift.start}
                    onChange={e => setBookingForm(prev => ({ ...prev, dinnerShift: { ...prev.dinnerShift, start: e.target.value } }))}
                    className="flex-1 rounded-lg border border-gray-200 bg-white px-2 py-1" />
                  <span>-</span>
                  <input type="time" value={bookingForm.dinnerShift.end}
                    onChange={e => setBookingForm(prev => ({ ...prev, dinnerShift: { ...prev.dinnerShift, end: e.target.value } }))}
                    className="flex-1 rounded-lg border border-gray-200 bg-white px-2 py-1" />
                </div>
              </div>
            </div>

            {/* Ngày nghỉ / lễ */}
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3 space-y-2 text-xs">
              <p className="font-bold text-gray-700">Ngày nghỉ / lễ:</p>
              <div className="flex gap-2">
                <input type="date" value={holidayDate} onChange={e => setHolidayDate(e.target.value)} className="rounded-lg border border-gray-200 bg-white px-2 py-1.5" />
                <input type="text" value={holidayLabel} onChange={e => setHolidayLabel(e.target.value)} placeholder="Tên ngày lễ (VD: Nghỉ Tết)" className="flex-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5" />
                <button
                  type="button"
                  onClick={() => {
                    if (!holidayDate) return;
                    setBookingForm(prev => ({
                      ...prev,
                      holidays: [...prev.holidays.filter(h => h.date !== holidayDate), { date: holidayDate, label: holidayLabel || 'Ngày nghỉ lễ' }],
                    }));
                    setHolidayDate('');
                    setHolidayLabel('');
                  }}
                  className="rounded-lg bg-purple-600 text-white px-3 py-1.5 font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm
                </button>
              </div>
              {bookingForm.holidays.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {bookingForm.holidays.map(h => (
                    <span key={h.date} className="inline-flex items-center gap-1.5 bg-white border border-red-200 text-red-700 px-2.5 py-1 rounded-full font-bold">
                      {h.date} · {h.label}
                      <button type="button" onClick={() => setBookingForm(prev => ({ ...prev, holidays: prev.holidays.filter(x => x.date !== h.date) }))} className="text-red-500 hover:text-red-700">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Tham số thời gian */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="text-xs font-bold text-gray-600">Đặt trước tối thiểu (phút)
                <input type="number" min="0" step="15" value={bookingForm.minAdvanceMinutes}
                  onChange={e => setBookingForm(prev => ({ ...prev, minAdvanceMinutes: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Đặt trước tối đa (ngày)
                <input type="number" min="1" max="180" value={bookingForm.maxAdvanceDays}
                  onChange={e => setBookingForm(prev => ({ ...prev, maxAdvanceDays: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Thời lượng giữ bàn (phút)
                <input type="number" min="30" step="15" value={bookingForm.tableDurationMinutes}
                  onChange={e => setBookingForm(prev => ({ ...prev, tableDurationMinutes: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Ân hạn trễ (phút)
                <input type="number" min="0" max="60" value={bookingForm.gracePeriodMinutes}
                  onChange={e => setBookingForm(prev => ({ ...prev, gracePeriodMinutes: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Giữ chỗ tạm (phút)
                <input type="number" min="1" max="60" value={bookingForm.holdMinutes}
                  onChange={e => setBookingForm(prev => ({ ...prev, holdMinutes: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Cảnh báo No-show từ (lần)
                <input type="number" min="1" max="10" value={bookingForm.noShowWarningThreshold}
                  onChange={e => setBookingForm(prev => ({ ...prev, noShowWarningThreshold: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
            </div>

            {/* Quy tắc tiền cọc & hoàn cọc */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="text-xs font-bold text-gray-600">Cọc phòng VIP (đ)
                <input type="number" min="0" step="50000" value={bookingForm.depositRules.vipAmount}
                  onChange={e => setBookingForm(prev => ({ ...prev, depositRules: { ...prev.depositRules, vipAmount: e.target.value } }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Đoàn đông từ (khách)
                <input type="number" min="2" value={bookingForm.depositRules.groupMinGuests}
                  onChange={e => setBookingForm(prev => ({ ...prev, depositRules: { ...prev.depositRules, groupMinGuests: e.target.value } }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Cọc đoàn đông (đ)
                <input type="number" min="0" step="50000" value={bookingForm.depositRules.groupAmount}
                  onChange={e => setBookingForm(prev => ({ ...prev, depositRules: { ...prev.depositRules, groupAmount: e.target.value } }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">% cọc món đặt trước
                <input type="number" min="0" max="100" value={bookingForm.depositRules.preOrderPercent}
                  onChange={e => setBookingForm(prev => ({ ...prev, depositRules: { ...prev.depositRules, preOrderPercent: e.target.value } }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">Hủy miễn phí trước (giờ)
                <input type="number" min="0" max="72" value={bookingForm.cancelPolicy.freeCancelHours}
                  onChange={e => setBookingForm(prev => ({ ...prev, cancelPolicy: { ...prev.cancelPolicy, freeCancelHours: e.target.value } }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600">% hoàn trước hạn
                <input type="number" min="0" max="100" value={bookingForm.cancelPolicy.refundPercentBefore}
                  onChange={e => setBookingForm(prev => ({ ...prev, cancelPolicy: { ...prev.cancelPolicy, refundPercentBefore: e.target.value } }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
              <label className="text-xs font-bold text-gray-600 col-span-2">% hoàn sau hạn
                <input type="number" min="0" max="100" value={bookingForm.cancelPolicy.refundPercentAfter}
                  onChange={e => setBookingForm(prev => ({ ...prev, cancelPolicy: { ...prev.cancelPolicy, refundPercentAfter: e.target.value } }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
              </label>
            </div>
          </div>

        </form>
    </Modal>
  );
};

export default SettingsModal;

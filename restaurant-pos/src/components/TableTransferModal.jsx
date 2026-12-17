import React, { useState } from 'react';
import { ArrowLeftRight, Merge, X, Check, AlertCircle, ArrowRight } from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { formatPrice } from '../data/mockData';

const TableTransferModal = ({ isOpen, onClose, currentTable }) => {
  const { tables, transferTable, mergeTables, addToast } = useRestaurant();
  const [mode, setMode] = useState('transfer'); // 'transfer' or 'merge'
  const [targetTableId, setTargetTableId] = useState('');

  if (!isOpen || !currentTable) return null;

  // Với chuyển bàn: Chọn bất kỳ bàn nào khác bàn hiện tại (thường là bàn trống)
  // Với gộp bàn: Chọn bàn khác đang có khách (occupied/attention)
  const availableTargetTables = tables.filter(t => t.id !== currentTable.id);

  const handleAction = () => {
    if (!targetTableId) {
      addToast('Vui lòng chọn bàn đích!', 'error');
      return;
    }

    const tId = Number(targetTableId);
    if (mode === 'transfer') {
      transferTable(currentTable.id, tId);
    } else {
      mergeTables(currentTable.id, tId);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div 
        className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl animate-scale-up"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-dark-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary-500/20 border border-primary-500/40 flex items-center justify-center text-primary-400">
              {mode === 'transfer' ? <ArrowLeftRight className="w-5 h-5" /> : <Merge className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-black text-base">
                {mode === 'transfer' ? 'CHUYỂN BÀN KHÁCH' : 'GỘP HÓA ĐƠN BÀN'}
              </h3>
              <p className="text-xs text-gray-300">Thao tác tại {currentTable.name} ({currentTable.currentOrder?.length || 0} món)</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-all">
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="p-4 bg-gray-50 border-b border-gray-200 flex gap-2">
          <button
            onClick={() => { setMode('transfer'); setTargetTableId(''); }}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
              mode === 'transfer' 
                ? 'bg-dark-900 text-white shadow' 
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4" /> 1. Chuyển sang bàn mới
          </button>
          <button
            onClick={() => { setMode('merge'); setTargetTableId(''); }}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
              mode === 'merge' 
                ? 'bg-primary-500 text-white shadow' 
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Merge className="w-4 h-4" /> 2. Gộp vào bàn khác
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className="p-3 bg-orange-50 border border-orange-200 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-orange-600 uppercase">Bàn hiện tại (Nguồn)</span>
              <h4 className="font-black text-base text-dark-900">{currentTable.name}</h4>
              <p className="text-xs text-gray-600">{currentTable.currentOrder?.length} món · {formatPrice(currentTable.totalAmount)}</p>
            </div>
            <ArrowRight className="w-5 h-5 text-orange-400" />
            <div className="text-right">
              <span className="text-[10px] font-bold text-gray-500 uppercase">Bàn đích</span>
              <h4 className="font-black text-base text-primary-600">
                {targetTableId ? tables.find(t => t.id === Number(targetTableId))?.name : 'Chưa chọn'}
              </h4>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 block mb-2">
              {mode === 'transfer' ? 'Chọn bàn trống để chuyển tới:' : 'Chọn bàn có khách để gộp vào:'}
            </label>

            <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1">
              {availableTargetTables.map(t => {
                const isSelected = String(t.id) === String(targetTableId);
                const isOccupied = t.status === 'occupied' || t.status === 'attention';

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTargetTableId(t.id)}
                    className={`p-3 rounded-xl border text-left transition-all btn-press ${
                      isSelected
                        ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-500'
                        : isOccupied
                        ? 'border-red-200 bg-red-50/50 hover:border-red-300'
                        : 'border-emerald-200 bg-emerald-50/50 hover:border-emerald-300'
                    }`}
                  >
                    <div className="font-black text-xs text-dark-900">{t.name}</div>
                    <div className="text-[10px] font-semibold mt-0.5 flex items-center gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full ${isOccupied ? 'bg-red-500' : 'bg-emerald-500'}`} />
                      <span className={isOccupied ? 'text-red-600' : 'text-emerald-700'}>
                        {isOccupied ? 'Có khách' : 'Trống'}
                      </span>
                    </div>
                    {isOccupied && (
                      <div className="text-[9px] text-gray-500 mt-1 font-mono">{formatPrice(t.totalAmount)}</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {mode === 'merge' && (
            <p className="text-[11px] text-gray-500 bg-gray-50 p-2.5 rounded-xl border border-gray-200">
              ℹ️ Toàn bộ món ăn của <strong>{currentTable.name}</strong> sẽ được cộng dồn vào bàn đích. Bàn {currentTable.name} sau đó sẽ được làm trống.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 bg-white flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 btn-press"
          >
            Hủy
          </button>
          <button
            onClick={handleAction}
            disabled={!targetTableId}
            className="px-5 py-2 rounded-xl text-xs font-black bg-primary-500 hover:bg-primary-600 disabled:bg-gray-300 text-white shadow-lg shadow-primary-500/20 btn-press flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" /> Xác nhận {mode === 'transfer' ? 'Chuyển bàn' : 'Gộp bàn'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TableTransferModal;

import React, { useState } from 'react';
import { ArrowLeftRight, Merge, Scissors, Link2, X, Check, ArrowRight } from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { formatPrice } from '../data/mockData';

const TableTransferModal = ({ isOpen, onClose, currentTable, initialMode = 'transfer' }) => {
  const { tables, transferTable, mergeTables, splitTableItems, joinTablesForGroup, addToast } = useRestaurant();
  const [mode, setMode] = useState(initialMode); // 'transfer' | 'merge' | 'split' | 'join'
  const [targetTableId, setTargetTableId] = useState('');
  const [selectedItemIndices, setSelectedItemIndices] = useState([]);
  const [joinTableIds, setJoinTableIds] = useState([]);

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode || 'transfer');
      setTargetTableId('');
      setSelectedItemIndices([]);
      setJoinTableIds([]);
    }
  }, [isOpen, initialMode]);

  if (!isOpen || !currentTable) return null;

  const availableTargetTables = tables.filter(t => t.id !== currentTable.id);
  const currentItems = currentTable.currentOrder || [];

  const handleAction = () => {
    if (mode === 'join') {
      if (joinTableIds.length === 0) {
        addToast('Vui lòng chọn ít nhất 1 bàn khác để ghép cùng!', 'error');
        return;
      }
      if (joinTablesForGroup(currentTable.id, joinTableIds)) onClose();
      return;
    }

    if (!targetTableId) {
      addToast('Vui lòng chọn bàn đích!', 'error');
      return;
    }
    const tId = Number(targetTableId);
    if (mode === 'transfer') {
      transferTable(currentTable.id, tId);
    } else if (mode === 'merge') {
      mergeTables(currentTable.id, tId);
    } else if (mode === 'split') {
      if (selectedItemIndices.length === 0) {
        addToast('Vui lòng tick chọn ít nhất 1 món để tách / chuyển!', 'error');
        return;
      }
      if (!splitTableItems(currentTable.id, tId, selectedItemIndices)) return;
    }
    onClose();
  };

  const toggleItemIndex = (idx) => {
    setSelectedItemIndices(prev => (prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]));
  };

  const toggleJoinTable = (id) => {
    setJoinTableIds(prev => (prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl animate-scale-up max-h-[92dvh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-dark-900 text-white flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary-500/20 border border-primary-500/40 flex items-center justify-center text-primary-400">
              {mode === 'transfer' ? <ArrowLeftRight className="w-5 h-5" /> : mode === 'merge' ? <Merge className="w-5 h-5" /> : mode === 'split' ? <Scissors className="w-5 h-5" /> : <Link2 className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-black text-base">
                {mode === 'transfer' ? 'CHUYỂN BÀN KHÁCH' : mode === 'merge' ? 'GỘP HÓA ĐƠN BÀN' : mode === 'split' ? 'TÁCH / CHUYỂN MÓN SANG BÀN' : 'GHÉP NHIỀU BÀN CHO ĐOÀN'}
              </h3>
              <p className="text-xs text-gray-300">Thao tác tại {currentTable.name} ({currentItems.length} món)</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-all">
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="p-3 bg-gray-50 border-b border-gray-200 grid grid-cols-2 sm:grid-cols-4 gap-1.5 flex-shrink-0">
          {[
            { id: 'transfer', label: 'Chuyển bàn', icon: <ArrowLeftRight className="w-3.5 h-3.5" /> },
            { id: 'merge', label: 'Gộp bill', icon: <Merge className="w-3.5 h-3.5" /> },
            { id: 'split', label: 'Tách/Chuyển món', icon: <Scissors className="w-3.5 h-3.5" /> },
            { id: 'join', label: 'Ghép đoàn', icon: <Link2 className="w-3.5 h-3.5" /> },
          ].map(m => (
            <button
              key={m.id}
              type="button"
              onClick={() => { setMode(m.id); setTargetTableId(''); }}
              className={`py-2 px-2 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 transition-all ${
                mode === m.id ? 'bg-dark-900 text-white shadow' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
              }`}
            >
              {m.icon} <span>{m.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {mode !== 'join' && (
            <div className="p-3 bg-orange-50 border border-orange-200 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-orange-600 uppercase">Bàn nguồn</span>
                <h4 className="font-black text-base text-dark-900">{currentTable.name}</h4>
                <p className="text-xs text-gray-600">{currentItems.length} món · {formatPrice(currentTable.totalAmount)}</p>
              </div>
              <ArrowRight className="w-5 h-5 text-orange-400" />
              <div className="text-right">
                <span className="text-[10px] font-bold text-gray-500 uppercase">Bàn đích</span>
                <h4 className="font-black text-base text-primary-600">
                  {targetTableId ? tables.find(t => t.id === Number(targetTableId))?.name : 'Chưa chọn'}
                </h4>
              </div>
            </div>
          )}

          {mode === 'split' && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-700">1. Tick chọn các món muốn tách / chuyển sang bàn khác ({selectedItemIndices.length} món):</p>
              {currentItems.length === 0 ? (
                <p className="text-xs text-gray-400 italic">Bàn này chưa có món nào để tách.</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {currentItems.map((it, idx) => (
                    <label key={idx} className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs cursor-pointer ${
                      selectedItemIndices.includes(idx) ? 'border-orange-500 bg-orange-50' : 'border-gray-200 bg-gray-50'
                    }`}>
                      <span className="flex items-center gap-2 font-bold min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedItemIndices.includes(idx)}
                          onChange={() => toggleItemIndex(idx)}
                          className="accent-orange-600 w-4 h-4"
                        />
                        <span className="truncate">{it.quantity}× {it.name}</span>
                      </span>
                      <span className="font-mono font-bold text-gray-700">{formatPrice(it.price * it.quantity)}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-gray-700 block mb-2">
              {mode === 'transfer'
                ? 'Chọn bàn trống để chuyển tới:'
                : mode === 'merge'
                ? 'Chọn bàn có khách để gộp hóa đơn vào:'
                : mode === 'split'
                ? '2. Chọn bàn đích nhận món đã tách (bàn trống hoặc bàn đang ngồi):'
                : `Chọn các bàn ghép chung cùng ${currentTable.name} (${joinTableIds.length} đã chọn):`}
            </label>

            <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1">
              {availableTargetTables.map(t => {
                const isSelected = mode === 'join' ? joinTableIds.includes(t.id) : String(t.id) === String(targetTableId);
                const isOccupied = t.status === 'occupied' || t.status === 'attention';

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => (mode === 'join' ? toggleJoinTable(t.id) : setTargetTableId(t.id))}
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
                        {isOccupied ? 'Có khách' : `${t.capacity} chỗ`}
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
              ℹ️ Toàn bộ món ăn của <strong>{currentTable.name}</strong> sẽ cộng dồn vào bàn đích và làm trống {currentTable.name}.
            </p>
          )}
          {mode === 'join' && (
            <p className="text-[11px] text-purple-800 bg-purple-50 p-2.5 rounded-xl border border-purple-200">
              ℹ️ Các bàn được chọn sẽ chia sẻ chung 1 phiên bàn với <strong>{currentTable.name}</strong> để phục vụ đoàn đông và thanh toán chung.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 bg-white flex justify-end gap-2 flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 btn-press"
          >
            Hủy
          </button>
          <button
            onClick={handleAction}
            disabled={mode === 'join' ? joinTableIds.length === 0 : !targetTableId || (mode === 'split' && selectedItemIndices.length === 0)}
            className="px-5 py-2 rounded-xl text-xs font-black bg-primary-500 hover:bg-primary-600 disabled:bg-gray-300 text-white shadow-lg shadow-primary-500/20 btn-press flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" /> Xác nhận {mode === 'transfer' ? 'Chuyển bàn' : mode === 'merge' ? 'Gộp bàn' : mode === 'split' ? 'Tách/Chuyển món' : 'Ghép bàn'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TableTransferModal;

// src/restaurant_mobile/RestaurantApp.tsx
// Ứng dụng Di động "Smart Restaurant POS - Nhà hàng Vị Ngon" (React Native)
import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  TextInput,
  Modal,
  Alert,
  FlatList,
  StatusBar,
  Dimensions
} from 'react-native';
import {
  INITIAL_MENU,
  INITIAL_TABLES,
  CATEGORIES,
  MenuItem,
  TableItem,
  CartItem,
  formatVND
} from './data';

const { width } = Dimensions.get('window');

// Local API endpoint (cho Android Emulator 10.0.2.2 hoặc máy thật)
const API_BASE = 'http://10.0.2.2/restaurant/api.php';

export default function RestaurantApp() {
  // Navigation State
  const [currentTab, setCurrentTab] = useState<'menu' | 'cart' | 'tracking' | 'booking' | 'pos'>('menu');

  // App Data State
  const [menuItems, setMenuItems] = useState<MenuItem[]>(INITIAL_MENU);
  const [tables, setTables] = useState<TableItem[]>(INITIAL_TABLES);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTableId, setSelectedTableId] = useState<number>(1);
  const [activeUser, setActiveUser] = useState<string>('Bạn');
  const [groupMembers, setGroupMembers] = useState<string[]>(['Bạn', 'Minh', 'Lan']);

  // Cart & Order State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderedItems, setOrderedItems] = useState<CartItem[]>([]);

  // Modal State
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [itemSize, setItemSize] = useState<string>('Vừa (M)');
  const [itemNote, setItemNote] = useState<string>('');
  const [itemQuantity, setItemQuantity] = useState<number>(1);
  const [showTableModal, setShowTableModal] = useState<boolean>(false);

  // Booking Form State
  const [bkName, setBkName] = useState<string>('');
  const [bkPhone, setBkPhone] = useState<string>('');
  const [bkDate, setBkDate] = useState<string>('2026-10-22');
  const [bkTime, setBkTime] = useState<string>('19:00');
  const [bkGuests, setBkGuests] = useState<string>('4');
  const [bkArea, setBkArea] = useState<string>('Trong nhà');
  const [bkDecor, setBkDecor] = useState<string>('none');

  // Split Bill & Loyalty State
  const [splitMode, setSplitMode] = useState<'equal' | 'item'>('equal');
  const [splitCount, setSplitCount] = useState<number>(2);
  const [loyaltyPhone, setLoyaltyPhone] = useState<string>('');
  const [loyaltyMember, setLoyaltyMember] = useState<{ name: string; tier: string; discount: number; points: number } | null>(null);

  // Lucky Spin State
  const [hasSpun, setHasSpun] = useState<boolean>(false);
  const [spinPrize, setSpinPrize] = useState<string | null>(null);

  // Try to sync with PHP MySQL backend on start
  useEffect(() => {
    fetchMenuFromBackend();
  }, []);

  const fetchMenuFromBackend = async () => {
    try {
      const res = await fetch(`${API_BASE}?action=get_menu`, { signal: AbortSignal.timeout(2500) });
      const data = await res.json();
      if (data.status === 'success' && data.data && data.data.length > 0) {
        setMenuItems(data.data);
      }
    } catch (e) {
      // Fallback silently to rich built-in data
      console.log('Running in offline/fallback mode for menu');
    }
  };

  // Filtered menu
  const filteredMenu = menuItems.filter(item => {
    const matchCat = selectedCategory === 'all' || item.category_code === selectedCategory;
    const matchSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  // Add item to cart
  const handleAddToCart = () => {
    if (!selectedDish) return;
    const newItem: CartItem = {
      cartId: Date.now().toString(),
      itemId: selectedDish.id,
      name: selectedDish.name,
      price: selectedDish.price,
      quantity: itemQuantity,
      size: itemSize,
      toppings: [],
      note: itemNote,
      added_by: activeUser
    };

    setCart(prev => [...prev, newItem]);
    setSelectedDish(null);
    setItemNote('');
    setItemQuantity(1);

    Alert.alert('Thành công', `Đã thêm "${selectedDish.name}" vào giỏ hàng (${activeUser} chọn)!`);
  };

  // Submit cart to kitchen
  const handleSendToKitchen = async () => {
    if (cart.length === 0) {
      Alert.alert('Thông báo', 'Giỏ hàng đang trống!');
      return;
    }

    // Try sending to PHP backend
    try {
      await fetch(`${API_BASE}?action=submit_qr_order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          table_id: selectedTableId,
          customer_name: `Khách Bàn ${selectedTableId}`,
          items: cart
        }),
        signal: AbortSignal.timeout(2000)
      });
    } catch (e) {
      console.log('Offline order submit fallback');
    }

    // Update local state
    setOrderedItems(prev => [...prev, ...cart]);
    setCart([]);

    // Update table status
    setTables(prev =>
      prev.map(t =>
        t.id === selectedTableId
          ? { ...t, status: 'occupied', current_order_total: t.current_order_total + cart.reduce((s, i) => s + i.price * i.quantity, 0) }
          : t
      )
    );

    Alert.alert(
      'Gửi Bếp Thành Công! 🎉',
      'Đơn đã được gửi xuống nhà bếp. Hãy vào mục "Đơn món" để theo dõi và tham gia Vòng Quay May Mắn!',
      [{ text: 'Xem đơn món', onPress: () => setCurrentTab('tracking') }]
    );
  };

  // Lucky spin trigger
  const handleSpinWheel = () => {
    if (hasSpun) {
      Alert.alert('Thông báo', 'Mỗi đơn hàng chỉ được quay thưởng 1 lần!');
      return;
    }

    const prizes = [
      '🍨 1 Món Tráng Miệng Chè Khúc Bạch Miễn Phí',
      '🎟️ Voucher Giảm 50.000đ Cho Lần Tới',
      '🏷️ Giảm Trực Tiếp 10% Hóa Đơn Này',
      '🍹 1 Ly Nước Ép Dưa Hấu Bạc Hà 0đ'
    ];
    const won = prizes[Math.floor(Math.random() * prizes.length)];
    setSpinPrize(won);
    setHasSpun(true);

    Alert.alert('CHÚC MỪNG BẠN! 🎊', `Bạn đã trúng:\n\n${won}\n\nNhân viên sẽ áp dụng trực tiếp cho hóa đơn của bạn.`);
  };

  // Check loyalty
  const handleCheckLoyalty = () => {
    if (loyaltyPhone.trim() === '0901234567') {
      setLoyaltyMember({ name: 'Nguyễn Văn An', tier: 'Vàng (Gold)', discount: 15, points: 1450 });
    } else if (loyaltyPhone.trim() === '0987654321') {
      setLoyaltyMember({ name: 'Trần Thị Bình', tier: 'Bạch Kim (Platinum)', discount: 20, points: 3820 });
    } else if (loyaltyPhone.trim().length >= 10) {
      setLoyaltyMember({ name: 'Khách hàng mới', tier: 'Đồng (Bronze)', discount: 5, points: 100 });
    } else {
      Alert.alert('Lỗi', 'Vui lòng nhập số điện thoại hợp lệ (10 số)!');
    }
  };

  // Booking submit
  const handleBookingSubmit = () => {
    if (!bkName || !bkPhone) {
      Alert.alert('Vui lòng nhập đủ thông tin', 'Họ tên và số điện thoại là bắt buộc.');
      return;
    }

    const bkgCode = 'BKG-' + Math.floor(100000 + Math.random() * 900000);
    Alert.alert(
      'Đặt Bàn Thành Công! 🎊',
      `Mã đặt bàn của bạn là: ${bkgCode}\n\nNhà hàng Vị Ngon sẽ liên hệ qua SĐT ${bkPhone} để xác nhận giữ chỗ trước giờ hẹn.`
    );

    setBkName('');
    setBkPhone('');
  };

  // Total cart amount
  const cartSubtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const discountAmount = loyaltyMember ? (cartSubtotal * loyaltyMember.discount) / 100 : 0;
  const vatAmount = (cartSubtotal - discountAmount) * 0.08;
  const cartFinalTotal = cartSubtotal - discountAmount + vatAmount;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#FF6B35" />

      {/* ================= HEADER ================= */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.brandContainer}>
            <Text style={styles.brandIcon}>🍴</Text>
            <View>
              <Text style={styles.brandName}>VỊ NGON RESTAURANT</Text>
              <Text style={styles.brandSub}>Smart Mobile Order & POS</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => Alert.alert('Gọi Phục Vụ 🔔', 'Nhân viên phục vụ sẽ đến bàn của bạn ngay!')}
            >
              <Text style={styles.actionBtnText}>🔔 Gọi</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => Alert.alert('Yêu Cầu Thanh Toán 💳', 'Thu ngân đang in hóa đơn cho bạn.')}
            >
              <Text style={styles.actionBtnText}>💳 Trả tiền</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Table & Group Order Bar */}
        <View style={styles.tableBar}>
          <TouchableOpacity style={styles.tableBadge} onPress={() => setShowTableModal(true)}>
            <Text style={styles.tableBadgeText}>📍 Đang ngồi: Bàn {String(selectedTableId).padStart(2, '0')} ▾</Text>
          </TouchableOpacity>
          <View style={styles.groupMemberRow}>
            <Text style={styles.memberLabel}>Tôi là:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {groupMembers.map(m => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setActiveUser(m)}
                  style={[styles.memberChip, activeUser === m && styles.memberChipActive]}
                >
                  <Text style={[styles.memberChipText, activeUser === m && styles.memberChipTextActive]}>
                    {m}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={styles.addMemberBtn}
                onPress={() => {
                  Alert.prompt
                    ? Alert.prompt('Thêm bạn cùng bàn', 'Nhập tên:', name => {
                        if (name) {
                          setGroupMembers(prev => [...prev, name]);
                          setActiveUser(name);
                        }
                      })
                    : Alert.alert('Thêm bạn', 'Đã thêm bạn "Thành" vào bàn gọi món!', [
                        {
                          text: 'OK',
                          onPress: () => {
                            setGroupMembers(prev => [...prev, 'Thành']);
                            setActiveUser('Thành');
                          }
                        }
                      ]);
                }}
              >
                <Text style={styles.addMemberText}>+ Bạn</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </View>

      {/* ================= MAIN CONTENT BASED ON TAB ================= */}
      {currentTab === 'menu' && (
        <View style={{ flex: 1 }}>
          {/* Search Bar */}
          <View style={styles.searchBox}>
            <Text style={{ fontSize: 14, marginRight: 6 }}>🔍</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Tìm kiếm món ăn, đồ uống..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          {/* Categories Horizontal Scroll */}
          <View style={styles.categoryContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12 }}>
              {CATEGORIES.map(cat => (
                <TouchableOpacity
                  key={cat.code}
                  onPress={() => setSelectedCategory(cat.code)}
                  style={[styles.catBtn, selectedCategory === cat.code && styles.catBtnActive]}
                >
                  <Text style={styles.catIcon}>{cat.icon}</Text>
                  <Text style={[styles.catText, selectedCategory === cat.code && styles.catTextActive]}>
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Menu Items List */}
          <FlatList
            data={filteredMenu}
            keyExtractor={item => item.id.toString()}
            contentContainerStyle={{ padding: 12, paddingBottom: 90 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.menuCard}
                activeOpacity={0.85}
                onPress={() => {
                  setSelectedDish(item);
                  setItemQuantity(1);
                }}
              >
                <Image source={{ uri: item.image }} style={styles.cardImage} />
                <View style={styles.cardContent}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.cardTitle}>{item.name}</Text>
                    <Text style={styles.cardRating}>★ {item.rating}</Text>
                  </View>
                  <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
                  <View style={styles.cardMetaRow}>
                    <Text style={styles.cardCalories}>🔥 {item.calories} kcal</Text>
                    {item.spice_level > 0 && (
                      <Text style={styles.cardSpice}>{'🌶️'.repeat(item.spice_level)}</Text>
                    )}
                    {item.allergens ? (
                      <Text style={styles.cardAllergens}>⚠️ {item.allergens}</Text>
                    ) : null}
                  </View>
                  <View style={styles.cardFooter}>
                    <Text style={styles.cardPrice}>{formatVND(item.price)}</Text>
                    <TouchableOpacity
                      style={styles.addBtn}
                      onPress={() => {
                        setSelectedDish(item);
                        setItemQuantity(1);
                      }}
                    >
                      <Text style={styles.addBtnText}>+ Thêm</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            )}
          />

          {/* Floating Cart Bar */}
          {cart.length > 0 && (
            <TouchableOpacity style={styles.floatingCart} onPress={() => setCurrentTab('cart')}>
              <View style={styles.floatingCartLeft}>
                <View style={styles.cartBadgeCount}>
                  <Text style={styles.cartBadgeText}>{cart.reduce((s, i) => s + i.quantity, 0)}</Text>
                </View>
                <Text style={styles.floatingCartTitle}>Xem giỏ hàng</Text>
              </View>
              <Text style={styles.floatingCartTotal}>{formatVND(cartSubtotal)} ›</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* ================= TAB 2: CART & SPLIT BILL ================= */}
      {currentTab === 'cart' && (
        <ScrollView style={styles.tabContent} contentContainerStyle={{ paddingBottom: 100 }}>
          <Text style={styles.screenHeading}>🛒 Giỏ Hàng Bàn {selectedTableId}</Text>

          {cart.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={{ fontSize: 40, marginBottom: 10 }}>🍽️</Text>
              <Text style={styles.emptyTitle}>Giỏ hàng đang trống</Text>
              <Text style={styles.emptyDesc}>Hãy chọn các món ngon từ thực đơn để tiếp tục.</Text>
              <TouchableOpacity style={styles.backToMenuBtn} onPress={() => setCurrentTab('menu')}>
                <Text style={styles.backToMenuText}>Xem thực đơn ngay</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* Cart Items */}
              {cart.map((item, idx) => (
                <View key={item.cartId} style={styles.cartItemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cartItemName}>{item.name}</Text>
                    <Text style={styles.cartItemMeta}>Khẩu phần: {item.size} · Người đặt: {item.added_by}</Text>
                    {item.note ? <Text style={styles.cartItemNote}>📝 {item.note}</Text> : null}
                    <Text style={styles.cartItemPrice}>{formatVND(item.price * item.quantity)}</Text>
                  </View>
                  <View style={styles.qtyControl}>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => {
                        const newCart = [...cart];
                        newCart[idx].quantity -= 1;
                        if (newCart[idx].quantity <= 0) newCart.splice(idx, 1);
                        setCart(newCart);
                      }}
                    >
                      <Text style={styles.qtyBtnText}>-</Text>
                    </TouchableOpacity>
                    <Text style={styles.qtyNum}>{item.quantity}</Text>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => {
                        const newCart = [...cart];
                        newCart[idx].quantity += 1;
                        setCart(newCart);
                      }}
                    >
                      <Text style={styles.qtyBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {/* Killer Feature 4: Chia tiền thông minh (Split Bill) */}
              <View style={styles.splitBox}>
                <Text style={styles.splitBoxTitle}>➗ Chia tiền bàn ăn (Smart Splitter)</Text>
                <View style={styles.splitToggleRow}>
                  <TouchableOpacity
                    style={[styles.splitTabBtn, splitMode === 'equal' && styles.splitTabBtnActive]}
                    onPress={() => setSplitMode('equal')}
                  >
                    <Text style={[styles.splitTabText, splitMode === 'equal' && styles.splitTabTextActive]}>Chia đều</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.splitTabBtn, splitMode === 'item' && styles.splitTabBtnActive]}
                    onPress={() => setSplitMode('item')}
                  >
                    <Text style={[styles.splitTabText, splitMode === 'item' && styles.splitTabTextActive]}>Theo món chọn</Text>
                  </TouchableOpacity>
                </View>

                {splitMode === 'equal' ? (
                  <View style={{ marginTop: 8 }}>
                    <View style={styles.stepperRow}>
                      <Text style={styles.stepperLabel}>Số người chia: {splitCount} người</Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <TouchableOpacity style={styles.stepBtn} onPress={() => setSplitCount(Math.max(1, splitCount - 1))}>
                          <Text style={styles.stepBtnText}>-</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.stepBtn} onPress={() => setSplitCount(splitCount + 1)}>
                          <Text style={styles.stepBtnText}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                    <Text style={styles.splitResultText}>
                      Mỗi người thanh toán: <Text style={{ color: '#FF6B35', fontWeight: 'bold' }}>{formatVND(Math.round(cartFinalTotal / splitCount))}</Text>
                    </Text>
                  </View>
                ) : (
                  <View style={{ marginTop: 8 }}>
                    <Text style={styles.splitResultText}>
                      Phần tiền của "{activeUser}": <Text style={{ color: '#FF6B35', fontWeight: 'bold' }}>{formatVND(cart.filter(c => c.added_by === activeUser).reduce((s, i) => s + i.price * i.quantity, 0))}</Text>
                    </Text>
                  </View>
                )}
              </View>

              {/* Tích điểm Loyalty */}
              <View style={styles.loyaltyBox}>
                <Text style={styles.loyaltyTitle}>👑 Tích điểm thành viên</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                  <TextInput
                    style={styles.loyaltyInput}
                    placeholder="Nhập SĐT (VD: 0901234567)"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="phone-pad"
                    value={loyaltyPhone}
                    onChangeText={setLoyaltyPhone}
                  />
                  <TouchableOpacity style={styles.loyaltyBtn} onPress={handleCheckLoyalty}>
                    <Text style={styles.loyaltyBtnText}>Áp dụng</Text>
                  </TouchableOpacity>
                </View>
                {loyaltyMember && (
                  <View style={styles.loyaltyCard}>
                    <Text style={styles.loyaltyCardName}>{loyaltyMember.name} · {loyaltyMember.tier}</Text>
                    <Text style={styles.loyaltyCardDesc}>✨ Điểm: {loyaltyMember.points} pts | Giảm giá: -{loyaltyMember.discount}%</Text>
                  </View>
                )}
              </View>

              {/* Calculation Summary */}
              <View style={styles.billSummaryBox}>
                <View style={styles.summaryRow}><Text style={styles.sumLabel}>Tạm tính:</Text><Text style={styles.sumVal}>{formatVND(cartSubtotal)}</Text></View>
                {loyaltyMember ? (
                  <View style={styles.summaryRow}><Text style={styles.sumLabel}>Giảm giá ({loyaltyMember.discount}%):</Text><Text style={[styles.sumVal, { color: '#16A34A' }]}>-{formatVND(discountAmount)}</Text></View>
                ) : null}
                <View style={styles.summaryRow}><Text style={styles.sumLabel}>Thuế VAT (8%):</Text><Text style={styles.sumVal}>{formatVND(vatAmount)}</Text></View>
                <View style={[styles.summaryRow, { borderTopWidth: 1, borderColor: '#E5E7EB', paddingTop: 8, marginTop: 4 }]}>
                  <Text style={styles.finalTotalLabel}>TỔNG THANH TOÁN:</Text>
                  <Text style={styles.finalTotalVal}>{formatVND(cartFinalTotal)}</Text>
                </View>
              </View>

              {/* Send Order Button */}
              <TouchableOpacity style={styles.sendOrderBtn} onPress={handleSendToKitchen}>
                <Text style={styles.sendOrderText}>👨‍🍳 GỬI THỰC ĐƠN XUỐNG BẾP</Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      )}

      {/* ================= TAB 3: TRACKING & LUCKY SPIN ================= */}
      {currentTab === 'tracking' && (
        <ScrollView style={styles.tabContent} contentContainerStyle={{ paddingBottom: 100 }}>
          <Text style={styles.screenHeading}>📋 Tiến Độ Món Ăn Bàn {selectedTableId}</Text>

          {/* Killer Feature 5: Vòng quay may mắn (Wait-time Gamification) */}
          <View style={styles.spinCard}>
            <Text style={styles.spinBadge}>🎁 MINIGAME CHỜ MÓN</Text>
            <Text style={styles.spinTitle}>Vòng Quay May Mắn 100% Trúng Quà</Text>
            <Text style={styles.spinDesc}>Nhận ngay 1 món tráng miệng miễn phí hoặc voucher giảm 10%!</Text>
            {spinPrize ? (
              <View style={styles.wonBox}>
                <Text style={styles.wonText}>🎉 BẠN ĐÃ TRÚNG:</Text>
                <Text style={styles.wonPrizeName}>{spinPrize}</Text>
              </View>
            ) : (
              <TouchableOpacity style={styles.spinBtn} onPress={handleSpinWheel}>
                <Text style={styles.spinBtnText}>🎲 QUAY THƯỞNG NGAY</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* List of ordered items with status */}
          <Text style={[styles.screenHeading, { fontSize: 15, marginTop: 16 }]}>Các món đã gọi:</Text>
          {orderedItems.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={{ fontSize: 30, marginBottom: 6 }}>⏳</Text>
              <Text style={styles.emptyTitle}>Chưa có món nào được đặt</Text>
              <Text style={styles.emptyDesc}>Sau khi bạn gửi đơn, các món sẽ xuất hiện tại đây.</Text>
            </View>
          ) : (
            orderedItems.map((item, idx) => (
              <View key={idx} style={styles.trackCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.trackName}>{item.name} x {item.quantity}</Text>
                  <Text style={styles.trackMeta}>Người đặt: {item.added_by} · {item.size}</Text>
                  {item.note ? <Text style={styles.trackNote}>Ghi chú: {item.note}</Text> : null}
                </View>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusText}>Đang chế biến 🍳</Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* ================= TAB 4: BOOKING (ĐẶT BÀN TRƯỚC) ================= */}
      {currentTab === 'booking' && (
        <ScrollView style={styles.tabContent} contentContainerStyle={{ paddingBottom: 100 }}>
          <Text style={styles.screenHeading}>📅 Đặt Bàn Trước Trực Tuyến</Text>
          <Text style={styles.screenSub}>Giữ chỗ tại nhà hàng Vị Ngon, chọn khu vực & gói tiệc</Text>

          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Họ và tên người đặt *</Text>
            <TextInput
              style={styles.formInput}
              placeholder="VD: Trần Văn Bình"
              placeholderTextColor="#9CA3AF"
              value={bkName}
              onChangeText={setBkName}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Số điện thoại liên hệ *</Text>
            <TextInput
              style={styles.formInput}
              placeholder="VD: 0912345678"
              placeholderTextColor="#9CA3AF"
              keyboardType="phone-pad"
              value={bkPhone}
              onChangeText={setBkPhone}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={styles.formLabel}>Ngày đặt</Text>
              <TextInput style={styles.formInput} value={bkDate} onChangeText={setBkDate} />
            </View>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={styles.formLabel}>Khung giờ</Text>
              <TextInput style={styles.formInput} value={bkTime} onChangeText={setBkTime} />
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={styles.formLabel}>Số người ăn</Text>
              <TextInput
                style={styles.formInput}
                keyboardType="numeric"
                value={bkGuests}
                onChangeText={setBkGuests}
              />
            </View>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={styles.formLabel}>Khu vực</Text>
              <TextInput style={styles.formInput} value={bkArea} onChangeText={setBkArea} />
            </View>
          </View>

          {/* Gói trang trí sự kiện */}
          <Text style={[styles.formLabel, { marginTop: 10, marginBottom: 8 }]}>Gói trang trí sự kiện:</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
            {[
              { id: 'none', title: 'Tiêu chuẩn', icon: '🍽️', price: '0đ' },
              { id: 'birthday', title: 'Sinh nhật', icon: '🎂', price: '+150k' },
              { id: 'anniversary', title: 'Kỷ niệm', icon: '🌹', price: '+200k' }
            ].map(pkg => (
              <TouchableOpacity
                key={pkg.id}
                onPress={() => setBkDecor(pkg.id)}
                style={[styles.decorCard, bkDecor === pkg.id && styles.decorCardActive]}
              >
                <Text style={{ fontSize: 22 }}>{pkg.icon}</Text>
                <Text style={[styles.decorTitle, bkDecor === pkg.id && styles.decorTitleActive]}>{pkg.title}</Text>
                <Text style={styles.decorPrice}>{pkg.price}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.submitBookingBtn} onPress={handleBookingSubmit}>
            <Text style={styles.submitBookingText}>✓ XÁC NHẬN ĐẶT BÀN NGAY</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* ================= TAB 5: POS MINI (QUẢN LÝ BÀN) ================= */}
      {currentTab === 'pos' && (
        <ScrollView style={styles.tabContent} contentContainerStyle={{ paddingBottom: 100 }}>
          <Text style={styles.screenHeading}>💻 Quản Lý Sơ Đồ 12 Bàn Ăn</Text>
          <View style={styles.legendRow}>
            <Text style={[styles.legendItem, { color: '#16A34A' }]}>● Trống</Text>
            <Text style={[styles.legendItem, { color: '#DC2626' }]}>● Đang ăn</Text>
            <Text style={[styles.legendItem, { color: '#D97706' }]}>● Đã đặt</Text>
            <Text style={[styles.legendItem, { color: '#2563EB' }]}>● Cần phục vụ</Text>
          </View>

          <View style={styles.tablesGrid}>
            {tables.map(tbl => {
              let bg = '#ECFDF5';
              let border = '#10B981';
              let textColor = '#065F46';

              if (tbl.status === 'occupied') {
                bg = '#FEF2F2';
                border = '#EF4444';
                textColor = '#991B1B';
              } else if (tbl.status === 'reserved') {
                bg = '#FFFBEB';
                border = '#F59E0B';
                textColor = '#92400E';
              } else if (tbl.status === 'attention') {
                bg = '#EFF6FF';
                border = '#3B82F6';
                textColor = '#1E40AF';
              }

              return (
                <TouchableOpacity
                  key={tbl.id}
                  style={[styles.tableGridCard, { backgroundColor: bg, borderColor: border }]}
                  onPress={() => {
                    setSelectedTableId(tbl.id);
                    Alert.alert(
                      tbl.name,
                      `Trạng thái: ${tbl.status.toUpperCase()}\nKhu vực: ${tbl.area}\nTổng tiền: ${formatVND(tbl.current_order_total)}`,
                      [
                        { text: 'Chọn bàn này để gọi món', onPress: () => setCurrentTab('menu') },
                        { text: 'Đóng', style: 'cancel' }
                      ]
                    );
                  }}
                >
                  <Text style={[styles.tblName, { color: textColor }]}>{tbl.name}</Text>
                  <Text style={styles.tblCap}>{tbl.capacity} người · {tbl.area}</Text>
                  <Text style={[styles.tblPrice, { color: textColor }]}>
                    {tbl.current_order_total > 0 ? formatVND(tbl.current_order_total) : '0đ'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      )}

      {/* ================= BOTTOM NAVIGATION BAR ================= */}
      <View style={styles.navBar}>
        <TouchableOpacity style={styles.navBtn} onPress={() => setCurrentTab('menu')}>
          <Text style={[styles.navIcon, currentTab === 'menu' && styles.navIconActive]}>📱</Text>
          <Text style={[styles.navText, currentTab === 'menu' && styles.navTextActive]}>Gọi món</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navBtn} onPress={() => setCurrentTab('cart')}>
          <View>
            <Text style={[styles.navIcon, currentTab === 'cart' && styles.navIconActive]}>🛒</Text>
            {cart.length > 0 && (
              <View style={styles.navCartBadge}>
                <Text style={styles.navCartBadgeText}>{cart.length}</Text>
              </View>
            )}
          </View>
          <Text style={[styles.navText, currentTab === 'cart' && styles.navTextActive]}>Giỏ hàng</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navBtn} onPress={() => setCurrentTab('tracking')}>
          <Text style={[styles.navIcon, currentTab === 'tracking' && styles.navIconActive]}>📋</Text>
          <Text style={[styles.navText, currentTab === 'tracking' && styles.navTextActive]}>Đơn món</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navBtn} onPress={() => setCurrentTab('booking')}>
          <Text style={[styles.navIcon, currentTab === 'booking' && styles.navIconActive]}>📅</Text>
          <Text style={[styles.navText, currentTab === 'booking' && styles.navTextActive]}>Đặt bàn</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navBtn} onPress={() => setCurrentTab('pos')}>
          <Text style={[styles.navIcon, currentTab === 'pos' && styles.navIconActive]}>💻</Text>
          <Text style={[styles.navText, currentTab === 'pos' && styles.navTextActive]}>POS</Text>
        </TouchableOpacity>
      </View>

      {/* ================= MODAL: CHỌN MÓN VÀ TÙY CHỈNH ================= */}
      <Modal visible={!!selectedDish} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBody}>
            {selectedDish && (
              <>
                <Image source={{ uri: selectedDish.image }} style={styles.modalImage} />
                <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setSelectedDish(null)}>
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>

                <View style={{ padding: 16 }}>
                  <Text style={styles.modalTitle}>{selectedDish.name}</Text>
                  <Text style={styles.modalPrice}>{formatVND(selectedDish.price)}</Text>
                  <Text style={styles.modalDesc}>{selectedDish.description}</Text>

                  {/* Size options */}
                  <Text style={styles.modalSubheading}>Khẩu phần:</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                    {['Nhỏ (S)', 'Vừa (M)', 'Lớn (L)'].map(s => (
                      <TouchableOpacity
                        key={s}
                        onPress={() => setItemSize(s)}
                        style={[styles.sizeBtn, itemSize === s && styles.sizeBtnActive]}
                      >
                        <Text style={[styles.sizeBtnText, itemSize === s && styles.sizeBtnTextActive]}>{s}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Note */}
                  <Text style={styles.modalSubheading}>Ghi chú cho bếp (Ít cay, không hành...):</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="VD: Không hành lá, nhiều đá..."
                    placeholderTextColor="#9CA3AF"
                    value={itemNote}
                    onChangeText={setItemNote}
                  />

                  {/* Quantity and Add */}
                  <View style={styles.modalActionRow}>
                    <View style={styles.qtyBox}>
                      <TouchableOpacity
                        style={styles.qtyActionBtn}
                        onPress={() => setItemQuantity(Math.max(1, itemQuantity - 1))}
                      >
                        <Text style={styles.qtyActionText}>-</Text>
                      </TouchableOpacity>
                      <Text style={styles.qtyActionNum}>{itemQuantity}</Text>
                      <TouchableOpacity
                        style={styles.qtyActionBtn}
                        onPress={() => setItemQuantity(itemQuantity + 1)}
                      >
                        <Text style={styles.qtyActionText}>+</Text>
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity style={styles.confirmAddBtn} onPress={handleAddToCart}>
                      <Text style={styles.confirmAddText}>Thêm · {formatVND(selectedDish.price * itemQuantity)}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: CHỌN BÀN ĂN ================= */}
      <Modal visible={showTableModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBody, { maxHeight: '70%', padding: 16 }]}>
            <Text style={styles.modalTitle}>Chọn Bàn Đang Ngồi</Text>
            <ScrollView style={{ marginTop: 12 }}>
              {tables.map(tbl => (
                <TouchableOpacity
                  key={tbl.id}
                  style={[styles.tableSelectItem, selectedTableId === tbl.id && styles.tableSelectItemActive]}
                  onPress={() => {
                    setSelectedTableId(tbl.id);
                    setShowTableModal(false);
                  }}
                >
                  <Text style={[styles.tableSelectName, selectedTableId === tbl.id && styles.tableSelectNameActive]}>
                    {tbl.name} ({tbl.area})
                  </Text>
                  <Text style={styles.tableSelectCap}>{tbl.capacity} người · {tbl.status}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.closeSimpleBtn} onPress={() => setShowTableModal(false)}>
              <Text style={{ textAlign: 'center', fontWeight: 'bold', color: '#4B5563' }}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB'
  },
  header: {
    backgroundColor: '#FF6B35',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  brandIcon: {
    fontSize: 24
  },
  brandName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: 0.5
  },
  brandSub: {
    fontSize: 11,
    color: '#FFEDD5'
  },
  headerActions: {
    flexDirection: 'row',
    gap: 6
  },
  actionBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10
  },
  actionBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold'
  },
  tableBar: {
    marginTop: 10,
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderRadius: 12,
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  tableBadge: {
    backgroundColor: '#FFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8
  },
  tableBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1E1E24'
  },
  groupMemberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginLeft: 10
  },
  memberLabel: {
    color: '#FFEDD5',
    fontSize: 11,
    fontWeight: '600'
  },
  memberChip: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginRight: 4
  },
  memberChipActive: {
    backgroundColor: '#FFF'
  },
  memberChipText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: 'bold'
  },
  memberChipTextActive: {
    color: '#FF6B35'
  },
  addMemberBtn: {
    backgroundColor: 'rgba(255,255,255,0.3)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6
  },
  addMemberText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: 'bold'
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    marginHorizontal: 12,
    marginTop: 10,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB'
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#111827',
    padding: 0
  },
  categoryContainer: {
    paddingVertical: 8
  },
  catBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginRight: 8
  },
  catBtnActive: {
    backgroundColor: '#FF6B35'
  },
  catIcon: {
    fontSize: 14,
    marginRight: 4
  },
  catText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563'
  },
  catTextActive: {
    color: '#FFF',
    fontWeight: 'bold'
  },
  menuCard: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F3F4F6',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 5
  },
  cardImage: {
    width: 105,
    height: '100%',
    backgroundColor: '#E5E7EB'
  },
  cardContent: {
    flex: 1,
    padding: 10,
    justifyContent: 'space-between'
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#111827',
    flex: 1
  },
  cardRating: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#F59E0B'
  },
  cardDesc: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2
  },
  cardMetaRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
    alignItems: 'center'
  },
  cardCalories: {
    fontSize: 10,
    color: '#9CA3AF'
  },
  cardSpice: {
    fontSize: 10
  },
  cardAllergens: {
    fontSize: 9,
    color: '#D97706',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 4,
    borderRadius: 4
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6
  },
  cardPrice: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FF6B35'
  },
  addBtn: {
    backgroundColor: '#FF6B35',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10
  },
  addBtnText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: 'bold'
  },
  floatingCart: {
    position: 'absolute',
    bottom: 65,
    left: 16,
    right: 16,
    backgroundColor: '#1E1E24',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 6
  },
  floatingCartLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  cartBadgeCount: {
    backgroundColor: '#FF6B35',
    width: 24,
    height: 24,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center'
  },
  cartBadgeText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold'
  },
  floatingCartTitle: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 13
  },
  floatingCartTotal: {
    color: '#FDBA74',
    fontSize: 14,
    fontWeight: 'bold'
  },
  tabContent: {
    flex: 1,
    padding: 16
  },
  screenHeading: {
    fontSize: 18,
    fontWeight: '900',
    color: '#111827',
    marginBottom: 4
  },
  screenSub: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 16
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#374151'
  },
  emptyDesc: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
    textAlign: 'center'
  },
  backToMenuBtn: {
    marginTop: 16,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12
  },
  backToMenuText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: 'bold'
  },
  cartItemRow: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F3F4F6'
  },
  cartItemName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#111827'
  },
  cartItemMeta: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2
  },
  cartItemNote: {
    fontSize: 11,
    color: '#D97706',
    marginTop: 2
  },
  cartItemPrice: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FF6B35',
    marginTop: 4
  },
  qtyControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center'
  },
  qtyBtnText: {
    fontSize: 14,
    fontWeight: 'bold'
  },
  qtyNum: {
    fontSize: 13,
    fontWeight: 'bold',
    width: 20,
    textAlign: 'center'
  },
  splitBox: {
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: 14,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB'
  },
  splitBoxTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 6
  },
  splitToggleRow: {
    flexDirection: 'row',
    gap: 6
  },
  splitTabBtn: {
    flex: 1,
    paddingVertical: 6,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    alignItems: 'center'
  },
  splitTabBtnActive: {
    backgroundColor: '#FFEDD5'
  },
  splitTabText: {
    fontSize: 11,
    color: '#6B7280',
    fontWeight: '600'
  },
  splitTabTextActive: {
    color: '#C2410C',
    fontWeight: 'bold'
  },
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  stepperLabel: {
    fontSize: 12,
    color: '#4B5563'
  },
  stepBtn: {
    width: 26,
    height: 26,
    backgroundColor: '#E5E7EB',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepBtnText: {
    fontWeight: 'bold'
  },
  splitResultText: {
    fontSize: 12,
    color: '#4B5563',
    marginTop: 6
  },
  loyaltyBox: {
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB'
  },
  loyaltyTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#374151'
  },
  loyaltyInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12
  },
  loyaltyBtn: {
    backgroundColor: '#1E1E24',
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 8
  },
  loyaltyBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold'
  },
  loyaltyCard: {
    marginTop: 8,
    padding: 8,
    backgroundColor: '#FEF3C7',
    borderRadius: 8
  },
  loyaltyCardName: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#92400E'
  },
  loyaltyCardDesc: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 2
  },
  billSummaryBox: {
    backgroundColor: '#FFF',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB'
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6
  },
  sumLabel: {
    fontSize: 12,
    color: '#6B7280'
  },
  sumVal: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#111827'
  },
  finalTotalLabel: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#111827'
  },
  finalTotalVal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FF6B35'
  },
  sendOrderBtn: {
    backgroundColor: '#FF6B35',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 16,
    elevation: 3
  },
  sendOrderText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '900'
  },
  spinCard: {
    backgroundColor: '#6D28D9',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginBottom: 16
  },
  spinBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    color: '#DDD6FE',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  spinTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: 'bold',
    marginTop: 4
  },
  spinDesc: {
    color: '#EDE9FE',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 12
  },
  spinBtn: {
    backgroundColor: '#FBBF24',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12
  },
  spinBtnText: {
    color: '#1E1E24',
    fontWeight: '900',
    fontSize: 12
  },
  wonBox: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    padding: 10,
    borderRadius: 10,
    alignItems: 'center'
  },
  wonText: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: 'bold'
  },
  wonPrizeName: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 2
  },
  trackCard: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB'
  },
  trackName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#111827'
  },
  trackMeta: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2
  },
  trackNote: {
    fontSize: 10,
    color: '#DC2626',
    marginTop: 2
  },
  statusBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6
  },
  statusText: {
    fontSize: 11,
    color: '#2563EB',
    fontWeight: 'bold'
  },
  formGroup: {
    marginBottom: 12
  },
  formLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 4
  },
  formInput: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#111827'
  },
  decorCard: {
    flex: 1,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center'
  },
  decorCardActive: {
    borderColor: '#FF6B35',
    backgroundColor: '#FFF7ED'
  },
  decorTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#4B5563',
    marginTop: 4
  },
  decorTitleActive: {
    color: '#C2410C'
  },
  decorPrice: {
    fontSize: 10,
    color: '#9CA3AF',
    marginTop: 2
  },
  submitBookingBtn: {
    backgroundColor: '#FF6B35',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 10
  },
  submitBookingText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold'
  },
  legendRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12
  },
  legendItem: {
    fontSize: 11,
    fontWeight: 'bold'
  },
  tablesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  tableGridCard: {
    width: (width - 52) / 3,
    height: 85,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 8,
    justifyContent: 'space-between'
  },
  tblName: {
    fontSize: 12,
    fontWeight: 'bold'
  },
  tblCap: {
    fontSize: 9,
    color: '#6B7280'
  },
  tblPrice: {
    fontSize: 11,
    fontWeight: 'bold'
  },
  navBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
    elevation: 8
  },
  navBtn: {
    alignItems: 'center',
    flex: 1
  },
  navIcon: {
    fontSize: 18,
    color: '#9CA3AF'
  },
  navIconActive: {
    transform: [{ scale: 1.1 }]
  },
  navText: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 2
  },
  navTextActive: {
    color: '#FF6B35',
    fontWeight: 'bold'
  },
  navCartBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#EF4444',
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center'
  },
  navCartBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: 'bold'
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end'
  },
  modalBody: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden'
  },
  modalImage: {
    width: '100%',
    height: 180,
    backgroundColor: '#E5E7EB'
  },
  modalCloseBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.5)',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center'
  },
  modalCloseText: {
    color: '#FFF',
    fontWeight: 'bold'
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111827'
  },
  modalPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FF6B35',
    marginTop: 2
  },
  modalDesc: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
    marginBottom: 10
  },
  modalSubheading: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 6
  },
  sizeBtn: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    alignItems: 'center'
  },
  sizeBtnActive: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FF6B35'
  },
  sizeBtnText: {
    fontSize: 11,
    color: '#4B5563',
    fontWeight: '600'
  },
  sizeBtnTextActive: {
    color: '#C2410C',
    fontWeight: 'bold'
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    marginBottom: 16
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center'
  },
  qtyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 4
  },
  qtyActionBtn: {
    width: 32,
    height: 32,
    backgroundColor: '#FFF',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center'
  },
  qtyActionText: {
    fontSize: 16,
    fontWeight: 'bold'
  },
  qtyActionNum: {
    width: 28,
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 13
  },
  confirmAddBtn: {
    flex: 1,
    backgroundColor: '#FF6B35',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center'
  },
  confirmAddText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: 'bold'
  },
  tableSelectItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#F3F4F6'
  },
  tableSelectItemActive: {
    backgroundColor: '#FFF7ED'
  },
  tableSelectName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#111827'
  },
  tableSelectNameActive: {
    color: '#FF6B35'
  },
  tableSelectCap: {
    fontSize: 11,
    color: '#6B7280'
  },
  closeSimpleBtn: {
    marginTop: 12,
    paddingVertical: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: 10
  }
});

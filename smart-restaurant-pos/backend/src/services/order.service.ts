import { prisma } from '../config/db';
import { io } from '../server';
import { notifyKitchen, notifyCashier, notifyTable, SOCKET_EVENTS } from '../socket/roomManager';

export interface CreateOrderItemInput {
  productId: string;
  quantity: number;
  unitPrice: number;
  selectedOptions?: any;
  itemNote?: string;
}

export class OrderService {
  /**
   * Create a new round order for an active table session
   */
  static async createOrder(data: {
    tableId: string;
    sessionId: string;
    items: CreateOrderItemInput[];
    note?: string;
  }) {
    const orderCode = `ORD-${Date.now().toString().slice(-6)}`;

    // Calculate total amount
    const totalAmount = data.items.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0
    );

    // Create Order & Items inside a transaction
    const order = await prisma.order.create({
      data: {
        tableId: data.tableId,
        sessionId: data.sessionId,
        orderCode,
        totalAmount,
        note: data.note,
        status: 'PENDING',
        items: {
          create: data.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            selectedOptions: item.selectedOptions || null,
            itemNote: item.itemNote,
            status: 'PENDING',
          })),
        },
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        table: true,
      },
    });

    // ⚡ REALTIME SYNC: Broadcast order creation to Kitchen & Cashier rooms
    notifyKitchen(io, SOCKET_EVENTS.ORDER_CREATED, order);
    notifyCashier(io, SOCKET_EVENTS.ORDER_CREATED, order);
    notifyTable(io, data.tableId, SOCKET_EVENTS.ORDER_CREATED, order);

    return order;
  }

  /**
   * Update overall order status (PENDING -> CONFIRMED -> IN_PREPARATION -> SERVED)
   */
  static async updateOrderStatus(orderId: string, status: 'CONFIRMED' | 'IN_PREPARATION' | 'SERVED' | 'COMPLETED' | 'CANCELLED') {
    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: { status },
      include: {
        table: true,
        items: { include: { product: true } },
      },
    });

    // ⚡ REALTIME SYNC: Notify table & cashier
    notifyTable(io, updatedOrder.tableId, SOCKET_EVENTS.ORDER_STATUS_CHANGED, updatedOrder);
    notifyCashier(io, SOCKET_EVENTS.ORDER_STATUS_CHANGED, updatedOrder);

    return updatedOrder;
  }

  /**
   * Update individual order item status (PENDING -> COOKING -> READY -> SERVED)
   */
  static async updateOrderItemStatus(orderItemId: string, status: 'COOKING' | 'READY' | 'SERVED' | 'CANCELLED') {
    const updatedItem = await prisma.orderItem.update({
      where: { id: orderItemId },
      data: { status },
      include: {
        order: {
          include: { table: true },
        },
        product: true,
      },
    });

    // ⚡ REALTIME SYNC
    notifyTable(io, updatedItem.order.tableId, SOCKET_EVENTS.ITEM_STATUS_CHANGED, updatedItem);
    notifyKitchen(io, SOCKET_EVENTS.ITEM_STATUS_CHANGED, updatedItem);

    return updatedItem;
  }
}

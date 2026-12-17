import { Server, Socket } from 'socket.io';

export const SOCKET_EVENTS = {
  // Join Room Events
  JOIN_KITCHEN: 'join:kitchen',
  JOIN_CASHIER: 'join:cashier',
  JOIN_TABLE: 'join:table',

  // Order Events
  ORDER_CREATED: 'order:created',         // Emitted to Kitchen & Cashier
  ORDER_STATUS_CHANGED: 'order:status_changed', // Emitted to Table & Cashier
  ITEM_STATUS_CHANGED: 'item:status_changed',   // Emitted to Table & Kitchen

  // Bill & Session Events
  BILL_REQUESTED: 'bill:requested',       // Emitted to Cashier
  BILL_PAID: 'bill:paid',                 // Emitted to Table & Kitchen
  SESSION_CLOSED: 'session:closed'        // Emitted to Table
};

export function setupSocketGateway(io: Server) {
  io.on('connection', (socket: Socket) => {
    console.log(`🔌 New client connected: ${socket.id}`);

    // Join Kitchen Room
    socket.on(SOCKET_EVENTS.JOIN_KITCHEN, () => {
      socket.join('kitchen');
      console.log(`👨‍🍳 Socket ${socket.id} joined kitchen room`);
    });

    // Join Cashier Room
    socket.on(SOCKET_EVENTS.JOIN_CASHIER, () => {
      socket.join('cashier');
      console.log(`💵 Socket ${socket.id} joined cashier room`);
    });

    // Join Table Room (Customer)
    socket.on(SOCKET_EVENTS.JOIN_TABLE, ({ tableId, sessionId }: { tableId: string; sessionId?: string }) => {
      if (tableId) {
        socket.join(`table:${tableId}`);
        console.log(`📱 Socket ${socket.id} joined table room: table:${tableId}`);
      }
      if (sessionId) {
        socket.join(`session:${sessionId}`);
        console.log(`🔑 Socket ${socket.id} joined session room: session:${sessionId}`);
      }
    });

    socket.on('disconnect', () => {
      console.log(`❌ Client disconnected: ${socket.id}`);
    });
  });
}

// Event Emitters Helpers
export const notifyKitchen = (io: Server, event: string, payload: any) => {
  io.to('kitchen').emit(event, payload);
};

export const notifyCashier = (io: Server, event: string, payload: any) => {
  io.to('cashier').emit(event, payload);
};

export const notifyTable = (io: Server, tableId: string, event: string, payload: any) => {
  io.to(`table:${tableId}`).emit(event, payload);
};

export const notifySession = (io: Server, sessionId: string, event: string, payload: any) => {
  io.to(`session:${sessionId}`).emit(event, payload);
};

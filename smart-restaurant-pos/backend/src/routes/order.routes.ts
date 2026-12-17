import { Router, Request, Response } from 'express';
import { OrderService } from '../services/order.service';

const router = Router();

// Create new multi-round order for table
router.post('/', async (req: Request, res: Response) => {
  try {
    const { tableId, sessionId, items, note } = req.body;
    if (!tableId || !sessionId || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Thiếu thông tin bàn, phiên làm việc hoặc danh sách món ăn' });
    }

    const order = await OrderService.createOrder({ tableId, sessionId, items, note });
    return res.status(201).json(order);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Update order status (Kitchen/Cashier action)
router.patch('/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const order = await OrderService.updateOrderStatus(id, status);
    return res.json(order);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Update individual item status (Kitchen action)
router.patch('/items/:itemId/status', async (req: Request, res: Response) => {
  try {
    const { itemId } = req.params;
    const { status } = req.body;
    const item = await OrderService.updateOrderItemStatus(itemId, status);
    return res.json(item);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;

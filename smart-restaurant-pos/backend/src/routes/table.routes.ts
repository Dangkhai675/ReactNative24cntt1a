import { Router, Request, Response } from 'express';
import { TableService } from '../services/table.service';

const router = Router();

// Verify QR Token endpoint for Customer Mobile Web App
router.get('/verify-qr/:token', async (req: Request, res: Response) => {
  try {
    const { token } = req.params;
    const result = await TableService.verifySessionToken(token);
    
    if (!result.valid) {
      return res.status(400).json(result);
    }

    return res.json(result);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Open Session for a Table (Cashier/Admin trigger)
router.post('/:id/open-session', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await TableService.openTableSession(id);
    return res.json(result);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;

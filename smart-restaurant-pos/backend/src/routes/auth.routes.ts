import { Router, Request, Response } from 'express';
import { AuthService } from '../services/auth.service';

const router = Router();

// Staff Login Endpoint (Admin, Cashier, Kitchen)
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Thiếu tên đăng nhập hoặc mật khẩu' });
    }

    const result = await AuthService.login(username, password);
    return res.json(result);
  } catch (error: any) {
    return res.status(401).json({ error: error.message });
  }
});

export default router;

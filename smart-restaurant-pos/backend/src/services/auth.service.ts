import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/db';

export class AuthService {
  static async login(username: string, passwordIn: string) {
    const user = await prisma.user.findUnique({
      where: { username },
    });

    if (!user || !user.isActive) {
      throw new Error('Tài khoản không tồn tại hoặc đã bị khóa');
    }

    const isMatch = await bcrypt.compare(passwordIn, user.password);
    if (!isMatch) {
      throw new Error('Mật khẩu không chính xác');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
      throw new Error('JWT_SECRET chưa được cấu hình an toàn (cần ít nhất 32 ký tự)');
    }

    const token = jwt.sign(
      { userId: user.id, username: user.username, role: user.role },
      secret,
      { expiresIn: '1d' }
    );

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
      },
    };
  }
}

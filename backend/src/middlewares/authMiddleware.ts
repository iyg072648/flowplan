import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    nickname: string;
  };
}

const DEFAULT_JWT_SECRET = 'flowplan_jwt_secret_key_2026_secure';

/**
 * Authorization 헤더에서 Bearer 토큰을 안전하게 추출합니다. (레거시 리팩토링 헬퍼)
 */
export function extractBearerToken(authHeader?: string): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export const authenticateJWT = (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = extractBearerToken(req.headers?.authorization);

  if (!token) {
    return res.status(401).json({ error: '인증 토큰(Bearer Token)이 필요합니다.' });
  }

  const secret = process.env.JWT_SECRET || DEFAULT_JWT_SECRET;

  try {
    const decoded = jwt.verify(token, secret) as { id: string; nickname: string };
    req.user = decoded;
    next();
  } catch {
    return res.status(403).json({ error: '유효하지 않거나 만료된 토큰입니다.' });
  }
};

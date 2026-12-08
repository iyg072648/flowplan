import jwt from 'jsonwebtoken';
import { authenticateJWT, extractBearerToken } from '../middlewares/authMiddleware';
import { parseTableOfContents, cleanChapterLine } from '../utils/ocrParser';

describe('레거시 코드 테스트 보강 및 리팩토링 안정성 검증', () => {
  describe('authMiddleware (레거시 리팩토링 + 엣지케이스)', () => {
    const createMockRes = () => {
      const res: any = {};
      res.status = jest.fn().mockReturnValue(res);
      res.json = jest.fn().mockReturnValue(res);
      return res;
    };

    it('extractBearerToken: 정상 Bearer 헤더에서 토큰을 추출한다', () => {
      expect(extractBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
      expect(extractBearerToken('Bearer   ')).toBeNull();
      expect(extractBearerToken('Basic xyz')).toBeNull();
      expect(extractBearerToken(undefined)).toBeNull();
    });

    it('헤더 누락 또는 빈 토큰 시 401을 반환한다', () => {
      const req: any = { headers: {} };
      const res = createMockRes();
      const next = jest.fn();

      authenticateJWT(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    it('유효하지 않은 토큰이면 403을 반환한다', () => {
      const req: any = { headers: { authorization: 'Bearer invalid.jwt.token' } };
      const res = createMockRes();
      const next = jest.fn();

      authenticateJWT(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    });

    it('유효한 JWT 토큰이면 req.user를 설정하고 next()를 호출한다', () => {
      const secret = process.env.JWT_SECRET || 'flowplan_jwt_secret_key_2026_secure';
      const token = jwt.sign({ id: 'u-100', nickname: '민수' }, secret, { expiresIn: '1h' });
      const req: any = { headers: { authorization: `Bearer ${token}` } };
      const res = createMockRes();
      const next = jest.fn();

      authenticateJWT(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(req.user.id).toBe('u-100');
      expect(req.user.nickname).toBe('민수');
    });
  });

  describe('ocrParser (레거시 리팩토링 회귀 검증)', () => {
    it('목차 머리말, 점선, 페이지 번호, 중복을 정제한다', () => {
      const raw = [
        '목차 (Contents)',
        '머리말',
        '1단원 지수와 로그 .......... 12p',
        '2단원 삼각함수 --- 45',
        '2단원 삼각함수 p.45',
        '3단원 수열 page 90',
        'a',
      ].join('\n');

      expect(parseTableOfContents(raw)).toEqual([
        '1단원 지수와 로그',
        '2단원 삼각함수',
        '3단원 수열',
      ]);
    });

    it('빈 문자열 또는 공백만 입력되면 빈 배열을 반환한다', () => {
      expect(parseTableOfContents('')).toEqual([]);
      expect(parseTableOfContents('   \n  ')).toEqual([]);
      expect(cleanChapterLine('차례')).toBeNull();
    });
  });
});

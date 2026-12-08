import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import taskRoutes from './routes/taskRoutes';
import ocrRoutes from './routes/ocrRoutes';
import aiRoutes from './routes/aiRoutes';
import timerRoutes from './routes/timerRoutes';
import statsRoutes from './routes/statsRoutes';
import featureFlagRoutes from './routes/featureFlagRoutes';
import { initDB } from './config/db';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// 미들웨어
app.use(cors());
app.use(express.json());

// 헬스체크 및 핑 테스트 엔드포인트
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 라우터 연결
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api', taskRoutes);
app.use('/api/ocr', ocrRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/timer', timerRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/flags', featureFlagRoutes);

// DB 초기화 및 서버 기동
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 FlowPlan Backend Server is running on http://localhost:${PORT}`);
  });
});

export default app;

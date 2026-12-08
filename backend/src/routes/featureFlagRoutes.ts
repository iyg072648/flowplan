import { Router } from 'express';
import {
  getFeatureFlagsForUser,
  trackExperimentEvent,
  getExperimentReport,
} from '../controllers/featureFlagController';

const router = Router();

router.get('/', getFeatureFlagsForUser);
router.post('/events', trackExperimentEvent);
router.get('/experiments', getExperimentReport);

export default router;

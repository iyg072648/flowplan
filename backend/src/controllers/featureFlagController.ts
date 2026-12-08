import { Request, Response } from 'express';
import {
  evaluateAllFlags,
  assignABVariant,
  recordExperimentEvent,
  getExperimentSummary,
  ABVariant,
} from '../services/featureFlagService';

const HERO_CTA_EXPERIMENT_ID = 'hero_cta_experiment_v1';

/**
 * GET /api/flags?userId=<userId>
 * 환경변수 + 대상 사용자 기준 전체 Feature Flag 평가 및 A/B 테스트 할당 반환
 */
export const getFeatureFlagsForUser = (req: Request, res: Response) => {
  const userId = String(req.query.userId || (req as any).user?.id || 'anonymous');
  const flags = evaluateAllFlags(userId);
  const experiment = assignABVariant(HERO_CTA_EXPERIMENT_ID, userId);

  return res.status(200).json({
    success: true,
    userId,
    flags,
    experiments: {
      [HERO_CTA_EXPERIMENT_ID]: experiment,
    },
  });
};

/**
 * POST /api/flags/events
 * A/B 테스트 노출(exposure) 및 전환(conversion) 이벤트 기록
 */
export const trackExperimentEvent = (req: Request, res: Response) => {
  const { experimentId, userId, variant, eventType, metadata } = req.body || {};

  if (!experimentId || !userId || !['A', 'B'].includes(variant) || !['exposure', 'conversion'].includes(eventType)) {
    return res.status(400).json({
      success: false,
      error: 'experimentId, userId, variant(A|B), eventType(exposure|conversion)은 필수입니다.',
    });
  }

  const event = recordExperimentEvent({
    experimentId,
    userId,
    variant: variant as ABVariant,
    eventType,
    metadata,
  });

  return res.status(201).json({
    success: true,
    event,
  });
};

/**
 * GET /api/flags/experiments?experimentId=hero_cta_experiment_v1
 * 실험 Variant별 노출/전환 통계 및 최근 이벤트 로그 조회
 */
export const getExperimentReport = (req: Request, res: Response) => {
  const experimentId = String(req.query.experimentId || HERO_CTA_EXPERIMENT_ID);
  const summary = getExperimentSummary(experimentId);

  return res.status(200).json({
    success: true,
    data: summary,
  });
};

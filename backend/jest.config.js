/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.jest.test.ts'],
  collectCoverageFrom: [
    'src/utils/ocrParser.ts',
    'src/middlewares/authMiddleware.ts',
    'src/services/aiService.ts',
    'src/services/rescheduleService.ts',
    'src/services/timerService.ts',
    'src/services/statsService.ts',
    'src/services/featureFlagService.ts',
    'src/services/canaryRolloutService.ts',
    'src/services/studyPlanDomain.ts',
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
  coverageReporters: ['text', 'text-summary', 'lcov', 'json-summary'],
};

// forgot-password and reset-password are integration tests: they boot the built Next app
// (`next build` first) and need a MongoDB at MONGODB_TEST_URI (default localhost:27017).
// They run only with `npm run test:integration`, so the plain `npm test` used by CI stays self-contained.
const INTEGRATION_TESTS = ['/__tests__/forgot-password\\.test\\.js$', '/__tests__/reset-password\\.test\\.js$'];

module.exports = {
  testEnvironment: 'node',
  testPathIgnorePatterns: [
    '/node_modules/',
    '/marketplace-api/',
    ...(process.env.RUN_INTEGRATION_TESTS === 'true' ? [] : INTEGRATION_TESTS),
  ],
};

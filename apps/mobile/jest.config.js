/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testTimeout: 15000,
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testMatch: ['**/__tests__/**/*.test.ts?(x)', '**/src/**/*.test.ts?(x)'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@career-nav/design-tokens$': '<rootDir>/../../packages/design-tokens/src/index.ts',
    '^@career-nav/shared-types$': '<rootDir>/../../packages/shared-types/src/index.ts',
    '^@career-nav/shared-validation$': '<rootDir>/../../packages/shared-validation/src/index.ts',
    '^@career-nav/api-contracts$': '<rootDir>/../../packages/api-contracts/src/index.ts',
    '^@career-nav/domain$': '<rootDir>/../../packages/domain/src/index.ts',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg|lucide-react-native)',
  ],
};

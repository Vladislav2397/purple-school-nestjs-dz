import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    env: {
      MONGODB_URI:
        'mongodb://admin:admin@localhost:27017/nestjs-dz-test?authSource=admin',
      JWT_SECRET: 'test-only-jwt-secret-at-least-32-bytes',
      // Не создавать администратора из локального .env
      ADMIN_EMAIL: '',
      ADMIN_PASSWORD: '',
    },
  },
});

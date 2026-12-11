import { defineConfig } from '@playwright/test';

// E2E_PORT, falls 4173 belegt ist
const PORT = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
	testDir: 'tests/e2e',
	testMatch: '**/*.e2e.ts',
	workers: 1,
	fullyParallel: false,
	use: { baseURL: `http://localhost:${PORT}` },
	webServer: {
		// Echter Produktionsserver (node server.js) mit eigenem Testdatenverzeichnis
		command: 'rm -rf test-data/e2e && npm run build && node server.js',
		port: PORT,
		reuseExistingServer: !process.env.CI,
		env: {
			PORT: String(PORT),
			DATA_DIR: 'test-data/e2e',
			APP_SECRET: 'e2e-test-secret-nur-fuer-tests-0123456789abcdef',
			ORIGIN: `http://localhost:${PORT}`
		}
	}
});

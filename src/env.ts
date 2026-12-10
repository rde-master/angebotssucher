import { defineEnvVars } from '@sveltejs/kit/env';
import {
	parseAppSecret,
	parseBaseUrl,
	parseDataDir,
	parseLogLevel,
	parsePort
} from './lib/env-parsers';

export const variables = defineEnvVars({
	APP_SECRET: {
		description:
			'Pflicht (wird beim Start geprüft). Geheimer Schlüssel (mind. 32 Zeichen) zum Verschlüsseln von Zugangsdaten und Signieren von Sitzungen.',
		schema: parseAppSecret
	},
	DATA_DIR: {
		description: 'Datenverzeichnis für Datenbank, Mails, Anhänge und Sicherungen. Standard: /data',
		schema: parseDataDir
	},
	PORT: {
		description: 'Port des HTTP-Servers. Standard: 3000',
		schema: parsePort
	},
	BASE_URL: {
		description:
			'Öffentliche Adresse der App, z. B. https://angebote.example.lan (für Links, Kalender-Feed, MCP-Konfiguration).',
		schema: parseBaseUrl
	},
	LOG_LEVEL: {
		description: 'fatal | error | warn | info | debug | trace. Standard: info',
		schema: parseLogLevel
	}
});

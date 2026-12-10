import type { LogLevel } from '#lib/env-parsers.js';

const ORDER: Record<LogLevel, number> = {
	fatal: 0,
	error: 1,
	warn: 2,
	info: 3,
	debug: 4,
	trace: 5
};
let current: LogLevel = 'info';

export function setLogLevel(level: LogLevel) {
	current = level;
}

function write(level: LogLevel, bereich: string, message: string, extra?: unknown) {
	if (ORDER[level] > ORDER[current]) return;
	const line = `${new Date().toISOString()} ${level.toUpperCase().padEnd(5)} [${bereich}] ${message}`;
	const out = ORDER[level] <= 1 ? console.error : ORDER[level] === 2 ? console.warn : console.log;
	if (extra !== undefined) out(line, extra);
	else out(line);
}

export const log = {
	fatal: (b: string, m: string, e?: unknown) => write('fatal', b, m, e),
	error: (b: string, m: string, e?: unknown) => write('error', b, m, e),
	warn: (b: string, m: string, e?: unknown) => write('warn', b, m, e),
	info: (b: string, m: string, e?: unknown) => write('info', b, m, e),
	debug: (b: string, m: string, e?: unknown) => write('debug', b, m, e),
	trace: (b: string, m: string, e?: unknown) => write('trace', b, m, e)
};

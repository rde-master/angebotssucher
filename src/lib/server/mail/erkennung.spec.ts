import { describe, expect, it } from 'vitest';
import {
	antwortBetreff,
	istAutomatischeAntwort,
	istUnzustellbar,
	messageIds,
	parseKopfzeilen,
	rueckkehrDatum,
	werteBounceAus
} from './erkennung';

describe('parseKopfzeilen', () => {
	it('entfaltet Folgezeilen und verbindet mehrfache Header', () => {
		const k = parseKopfzeilen(
			'References: <a@x.de>\r\n <b@x.de>\r\nIn-Reply-To: <b@x.de>\r\nReceived: eins\r\nReceived: zwei\r\n'
		);
		expect(k['references']).toBe('<a@x.de> <b@x.de>');
		expect(k['in-reply-to']).toBe('<b@x.de>');
		expect(k['received']).toBe('eins, zwei');
	});

	it('kommt mit leeren Eingaben zurecht', () => {
		expect(parseKopfzeilen(undefined)).toEqual({});
	});
});

describe('messageIds', () => {
	it('findet alle IDs ohne Dopplungen', () => {
		expect(messageIds('<a@x.de> <b.as@y.de>\n<a@x.de>')).toEqual(['<a@x.de>', '<b.as@y.de>']);
		expect(messageIds(null)).toEqual([]);
	});
});

describe('istAutomatischeAntwort', () => {
	it('erkennt Auto-Submitted und Precedence', () => {
		expect(istAutomatischeAntwort({ 'auto-submitted': 'auto-replied' }, 'Re: Anfrage')).toBe(true);
		expect(istAutomatischeAntwort({ 'auto-submitted': 'no' }, 'Re: Anfrage')).toBe(false);
		expect(istAutomatischeAntwort({ precedence: 'auto_reply' }, 'x')).toBe(true);
		expect(istAutomatischeAntwort({ 'x-autoreply': 'yes' }, 'x')).toBe(true);
	});

	it('erkennt typische Betreffe', () => {
		expect(istAutomatischeAntwort({}, 'Abwesenheitsnotiz: Anfrage Dach')).toBe(true);
		expect(istAutomatischeAntwort({}, 'Automatische Antwort: Anfrage')).toBe(true);
		expect(istAutomatischeAntwort({}, 'Out of Office: Anfrage')).toBe(true);
		expect(istAutomatischeAntwort({}, 'AW: Anfrage: Neue Fenster')).toBe(false);
	});
});

describe('rueckkehrDatum', () => {
	const bezug = new Date('2026-12-10T12:00:00Z');

	it('liest numerische Daten', () => {
		expect(rueckkehrDatum('Ich bin bis zum 15.01.2027 nicht im Büro.', bezug)).toBe('2027-01-15');
		expect(rueckkehrDatum('Ab dem 7.1. bin ich wieder da.', bezug)).toBe('2027-01-07');
		expect(rueckkehrDatum('bis einschließlich 20.12. abwesend', bezug)).toBe('2026-12-20');
	});

	it('liest ausgeschriebene Monate', () => {
		expect(rueckkehrDatum('Wieder erreichbar ab 3. Februar 2027.', bezug)).toBe('2027-02-03');
	});

	it('gibt null ohne Datum', () => {
		expect(rueckkehrDatum('Ich bin derzeit nicht im Büro.', bezug)).toBeNull();
	});
});

describe('Unzustellbar', () => {
	it('erkennt Bounces', () => {
		expect(
			istUnzustellbar(
				{ 'content-type': 'multipart/report; report-type=delivery-status; boundary=x' },
				'a@b.de',
				'x'
			)
		).toBe(true);
		expect(istUnzustellbar({}, 'MAILER-DAEMON@mx.example.de', 'x')).toBe(true);
		expect(istUnzustellbar({}, 'info@firma.de', 'Undeliverable: Anfrage')).toBe(true);
		expect(istUnzustellbar({}, 'info@firma.de', 'AW: Anfrage')).toBe(false);
	});

	it('wertet DSN aus', () => {
		const info = werteBounceAus(
			[
				'Reporting-MTA: dns; mx.example.de',
				'',
				'Final-Recipient: rfc822; falsch@firma.de',
				'Action: failed',
				'Status: 5.1.1',
				'Diagnostic-Code: smtp; 550 5.1.1 User unknown',
				'',
				'Message-ID: <abc.as@meine.de>',
				'Subject: Anfrage'
			].join('\n')
		);
		expect(info.adresse).toBe('falsch@firma.de');
		expect(info.grund).toContain('User unknown');
		expect(info.messageIds).toEqual(['<abc.as@meine.de>']);
	});
});

describe('antwortBetreff', () => {
	it('setzt AW: genau einmal', () => {
		expect(antwortBetreff('Anfrage')).toBe('AW: Anfrage');
		expect(antwortBetreff('Re: AW: Anfrage')).toBe('AW: Anfrage');
	});
});

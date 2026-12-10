import { beforeEach, describe, expect, it } from 'vitest';
import { useTestDb } from '../test/db';
import { aktivitaeten } from './aktivitaet';
import { aufgabeAnlegen, aufgabeErledigt, aufgabenDesProjekts, faelligeAufgaben } from './aufgaben';
import { firmaAnlegen, projekteDerFirma } from './firmen';
import { notizAnlegen, notizenFuer } from './notizen';
import {
	firmaHinzufuegen,
	projektAnlegen,
	projektFirmaHolen,
	projektFirmen,
	projekteListe,
	statusAutomatik,
	statusSetzen
} from './projekte';
import { statusListe, statusLoeschen, statusMitRolle } from './stammdaten';

beforeEach(() => {
	useTestDb();
});

describe('Projekte', () => {
	it('legt Projekt an und ordnet Firmen je Gewerk zu', () => {
		const p = projektAnlegen({ titel: 'Dachsanierung 2027', budgetCent: 5_000_000 });
		const f = firmaAnlegen({ name: 'Allround Bau' });
		const pf1 = firmaHinzufuegen(p.id, f.id, 1);
		const pf2 = firmaHinzufuegen(p.id, f.id, 2);
		expect(pf1).not.toBe(pf2);
		expect(firmaHinzufuegen(p.id, f.id, 1)).toBe(pf1);
		expect(projektFirmen(p.id)).toHaveLength(2);
		expect(projektFirmaHolen(pf1)?.statusRolle).toBe('vorgemerkt');
		expect(projekteListe()[0]).toMatchObject({ titel: 'Dachsanierung 2027', firmen: 2 });
		expect(projekteDerFirma(f.id)).toHaveLength(2);
	});

	it('setzt Status automatisch nur vorwärts', () => {
		const p = projektAnlegen({ titel: 'Fenster' });
		const f = firmaAnlegen({ name: 'Glas Klar' });
		const pf = firmaHinzufuegen(p.id, f.id, null);
		expect(statusAutomatik(pf, 'angefragt')).toBe(true);
		expect(statusAutomatik(pf, 'antwort')).toBe(true);
		expect(statusAutomatik(pf, 'angefragt')).toBe(false);
		statusSetzen(pf, statusMitRolle('beauftragt')!.id);
		expect(statusAutomatik(pf, 'antwort')).toBe(false);
		const texte = aktivitaeten({ projektId: p.id }).map((a) => a.text);
		expect(texte.some((t) => t.includes('Vorgemerkt → Angefragt'))).toBe(true);
	});

	it('löscht verwendete Status nur mit Ersatz', () => {
		const p = projektAnlegen({ titel: 'Test' });
		const f = firmaAnlegen({ name: 'F' });
		firmaHinzufuegen(p.id, f.id, null);
		const vorgemerkt = statusMitRolle('vorgemerkt')!;
		expect(() => statusLoeschen(vorgemerkt.id)).toThrow(/Ersatz/);
		statusLoeschen(vorgemerkt.id, statusMitRolle('angefragt')!.id);
		expect(statusListe().some((s) => s.id === vorgemerkt.id)).toBe(false);
		expect(projektFirmen(p.id)[0].statusRolle).toBe('angefragt');
	});
});

describe('Notizen und Aufgaben', () => {
	it('trennt Notizen nach Ebene', () => {
		const p = projektAnlegen({ titel: 'P' });
		const f = firmaAnlegen({ name: 'F' });
		const pf = firmaHinzufuegen(p.id, f.id, null);
		notizAnlegen({ projektId: p.id }, 'Projektnotiz');
		notizAnlegen({ firmaId: f.id }, 'Firmennotiz');
		notizAnlegen({ projektFirmaId: pf }, 'Telefonat am 12.12.');
		expect(notizenFuer({ projektId: p.id }).map((n) => n.text)).toEqual(['Projektnotiz']);
		expect(notizenFuer({ firmaId: f.id }).map((n) => n.text)).toEqual(['Firmennotiz']);
		expect(notizenFuer({ projektFirmaId: pf }).map((n) => n.text)).toEqual(['Telefonat am 12.12.']);
	});

	it('verwaltet Aufgaben mit Fälligkeit', () => {
		const p = projektAnlegen({ titel: 'P' });
		const a = aufgabeAnlegen(p.id, 'Pläne holen', '2026-12-01');
		aufgabeAnlegen(p.id, 'Später', '2027-05-01');
		aufgabeAnlegen(p.id, 'Ohne Datum', null);
		expect(faelligeAufgaben('2026-12-10').map((x) => x.text)).toEqual(['Pläne holen']);
		aufgabeErledigt(a.id, true);
		expect(faelligeAufgaben('2026-12-10')).toHaveLength(0);
		expect(aufgabenDesProjekts(p.id).map((x) => x.text)).toEqual([
			'Später',
			'Ohne Datum',
			'Pläne holen'
		]);
	});
});

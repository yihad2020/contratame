import { findHelpTopic, helpTopics, verifiedEmergencyNumbers } from '@/modules/legal/help-content';
import { documentStatusLabel, legalConfig, legalValue, missingLegalValues, PENDING_VALUE_LABEL } from '@/modules/legal/legal-config';
import { privacySections, termsSections } from '@/modules/legal/legal-content';

const allText = [
  ...termsSections.flatMap((section) => [section.title, ...section.paragraphs]),
  ...privacySections.flatMap((section) => [section.title, ...section.paragraphs]),
  ...helpTopics.flatMap((topic) => [topic.title, topic.subtitle, ...topic.entries.flatMap((entry) => [entry.title, entry.body])]),
].join('\n');

describe('legal config (RF-168, blockers)', () => {
  test('publishes the complete current policy without test or draft labels', () => {
    expect(missingLegalValues()).toEqual([]);
    expect(legalConfig.legalName).toBe('Contrátame!');
    expect(legalConfig.terms.isDraft).toBe(false);
    expect(legalConfig.privacy.isDraft).toBe(false);
  });

  test('renders pending values explicitly and labels the current version', () => {
    expect(legalValue(null)).toBe(PENDING_VALUE_LABEL);
    expect(legalValue(18)).toBe('18');
    expect(documentStatusLabel(legalConfig.terms)).toBe('Vigente · Versión 2026-12-19 · Vigencia: 2026-12-19');
    expect(missingLegalValues({ ...legalConfig, legalName: 'X', nit: '1', address: 'A', supportEmail: 'a@b.c', supportPhone: '1', minimumAge: 18,
      retention: { accountDataAfterClosure: 'a', chatMessages: 'a', supportTickets: 'a', reviews: 'a', locationData: 'a' },
      terms: { ...legalConfig.terms, effectiveDate: '2027-01-01' }, privacy: { ...legalConfig.privacy, effectiveDate: '2027-01-01' } })).toEqual([]);
  });
});

describe('help and legal copy (RNF-095)', () => {
  test('never uses forbidden role words', () => {
    expect(allText).not.toMatch(/\b(profesional|empleado)(es|s)?\b/i);
  });

  test('IMP-073: retention never promises automatic deletion or fixed terms', () => {
    const retention = privacySections.find((section) => section.key === 'retention')?.paragraphs.join(' ') ?? '';
    expect(retention).not.toMatch(/\d+ meses/);
    expect(retention).toMatch(/no elimina datos automáticamente/);
    expect(retention).toMatch(/Hablar con soporte/);
  });

  test('covers the required privacy topics', () => {
    const keys = privacySections.map((section) => section.key);
    expect(keys.length).toBeGreaterThanOrEqual(8);
    expect(privacySections.map((section) => section.title).join(' ')).toMatch(/derechos/i);
  });

  test('contains no visible placeholder values', () => {
    expect(allText).not.toContain(PENDING_VALUE_LABEL);
  });

  test('lists only emergency numbers verified on policia.bo', () => {
    expect(verifiedEmergencyNumbers.map((entry) => entry.number)).toEqual(['110', '119']);
    const emergencies = findHelpTopic('emergencies');
    expect(emergencies?.entries.map((entry) => entry.body).join(' ')).toMatch(/autoridades/);
  });

  test('every topic is reachable by key and unknown keys return null', () => {
    for (const topic of helpTopics) expect(findHelpTopic(topic.key)).toBe(topic);
    expect(findHelpTopic('admin')).toBeNull();
    expect(helpTopics.map((topic) => topic.key)).toEqual(expect.arrayContaining(['faq', 'safety', 'how-it-works', 'verification', 'notices', 'emergencies']));
  });
});

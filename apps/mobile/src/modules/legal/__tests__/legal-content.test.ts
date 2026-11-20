import { findHelpTopic, helpTopics, verifiedEmergencyNumbers } from '@/modules/legal/help-content';
import { documentStatusLabel, legalConfig, legalValue, missingLegalValues, PENDING_VALUE_LABEL } from '@/modules/legal/legal-config';
import { privacySections, termsSections } from '@/modules/legal/legal-content';

const allText = [
  ...termsSections.flatMap((section) => [section.title, ...section.paragraphs]),
  ...privacySections.flatMap((section) => [section.title, ...section.paragraphs]),
  ...helpTopics.flatMap((topic) => [topic.title, topic.subtitle, ...topic.entries.flatMap((entry) => [entry.title, entry.body])]),
].join('\n');

describe('legal config (RF-168, blockers)', () => {
  test('keeps every unconfirmed business value null and reports it', () => {
    expect(missingLegalValues()).toEqual([
      'legalName', 'nit', 'address', 'supportEmail', 'supportPhone', 'minimumAge',
      'retention.accountDataAfterClosure', 'retention.chatMessages', 'retention.supportTickets', 'retention.reviews', 'retention.locationData',
      'terms.effectiveDate', 'privacy.effectiveDate',
    ]);
    expect(legalConfig.terms.isDraft).toBe(true);
    expect(legalConfig.privacy.isDraft).toBe(true);
  });

  test('renders pending values explicitly and labels drafts', () => {
    expect(legalValue(null)).toBe(PENDING_VALUE_LABEL);
    expect(legalValue(18)).toBe('18');
    expect(documentStatusLabel(legalConfig.terms)).toBe('Borrador pendiente de revisión legal · Versión 2026-11-21-borrador · Vigencia: Pendiente de definir');
    expect(missingLegalValues({ ...legalConfig, legalName: 'X', nit: '1', address: 'A', supportEmail: 'a@b.c', supportPhone: '1', minimumAge: 18,
      retention: { accountDataAfterClosure: 'a', chatMessages: 'a', supportTickets: 'a', reviews: 'a', locationData: 'a' },
      terms: { ...legalConfig.terms, effectiveDate: '2027-01-01' }, privacy: { ...legalConfig.privacy, effectiveDate: '2027-01-01' } })).toEqual([]);
  });
});

describe('help and legal copy (RNF-095)', () => {
  test('never uses forbidden role words', () => {
    expect(allText).not.toMatch(/\b(profesional|empleado)(es|s)?\b/i);
  });

  test('covers the required privacy topics', () => {
    const keys = privacySections.map((section) => section.key);
    expect(keys.length).toBeGreaterThanOrEqual(8);
    expect(privacySections.map((section) => section.title).join(' ')).toMatch(/derechos/i);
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

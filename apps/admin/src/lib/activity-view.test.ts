import { describe, expect, test } from 'vitest';

import {
  activityScreenLabel,
  parseActivityAction,
  parseActivityModule,
  parseProfileId,
} from './activity-view';

describe('MOD-15 filtros de actividad', () => {
  test('acepta únicamente módulos y acciones cerradas', () => {
    expect(parseActivityModule('marketplace')).toBe('marketplace');
    expect(parseActivityModule('private_data')).toBeNull();
    expect(parseActivityAction('form_started')).toBe('form_started');
    expect(parseActivityAction('message_text')).toBeNull();
  });

  test('acepta UUID de perfil y rechaza identificadores incompletos', () => {
    expect(parseProfileId(' 11111111-1111-4111-8111-111111111111 '))
      .toBe('11111111-1111-4111-8111-111111111111');
    expect(parseProfileId('11111111')).toBeNull();
    expect(parseProfileId(undefined)).toBeNull();
  });

  test('presenta pantallas normalizadas sin reconstruir rutas', () => {
    expect(activityScreenLabel('worker_onboarding_step')).toBe('Worker onboarding step');
    expect(activityScreenLabel('')).toBe('—');
  });
});

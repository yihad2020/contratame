import {
  hasErrors,
  nextStep,
  previousStep,
  signUpSteps,
  signUpStepTitles,
  stepForSignUpError,
  stepProgress,
  validateAccessStep,
  validatePersonalStep,
  validateStep,
} from '@/modules/auth/sign-up/sign-up-flow';

const form = { firstName: 'Ana', lastName: 'Prueba', email: 'ana@example.com', phone: '', password: 'segura123', passwordConfirmation: 'segura123' };

describe('IMP-032 sign-up flow', () => {
  test('has the seven approved steps in order', () => {
    expect(signUpSteps.map((step) => signUpStepTitles[step])).toEqual([
      'Bienvenida', 'Datos de acceso', 'Información personal', 'Foto de perfil', 'Seguridad y aceptación', 'Creando tu cuenta', 'Cuenta creada',
    ]);
  });

  test('navigates forward and back without leaving creating/created', () => {
    expect(nextStep('welcome')).toBe('access');
    expect(nextStep('created')).toBe('created');
    expect(previousStep('personal')).toBe('access');
    expect(previousStep('welcome')).toBeNull();
    expect(previousStep('creating')).toBeNull();
    expect(previousStep('created')).toBeNull();
  });

  test('progress counts only the four form steps', () => {
    expect(stepProgress('access')).toEqual({ index: 1, total: 4 });
    expect(stepProgress('consent')).toEqual({ index: 4, total: 4 });
    expect(stepProgress('welcome')).toBeNull();
    expect(stepProgress('created')).toBeNull();
  });

  test('validates access data (negative cases)', () => {
    expect(validateAccessStep({ email: 'mal', password: 'corta', passwordConfirmation: 'otra' })).toEqual({
      email: 'Ingresa un correo válido.',
      password: 'La contraseña debe tener al menos 8 caracteres.',
      passwordConfirmation: 'Las contraseñas no coinciden.',
    });
    expect(validateAccessStep({ email: 'a@b.co', password: ' segura123', passwordConfirmation: ' segura123' }).password).toMatch(/espacios/);
    expect(validateAccessStep(form)).toEqual({});
  });

  test('validates personal data', () => {
    expect(Object.keys(validatePersonalStep({ firstName: 'A', lastName: '', phone: '123' })).sort()).toEqual(['firstName', 'lastName', 'phone']);
    expect(validatePersonalStep({ firstName: 'Ana', lastName: 'Prueba', phone: '+591 700 00000' })).toEqual({});
  });

  test('requires acceptance on the consent step only', () => {
    expect(hasErrors(validateStep('consent', form, false))).toBe(true);
    expect(hasErrors(validateStep('consent', form, true))).toBe(false);
    expect(hasErrors(validateStep('photo', form, false))).toBe(false);
  });

  test('routes server errors to the step that can fix them', () => {
    expect(stepForSignUpError({ code: 'user_already_exists' })).toMatchObject({ step: 'access', field: 'email' });
    expect(stepForSignUpError({ code: 'weak_password', message: 'Password should be at least 8 characters' })).toMatchObject({ step: 'access', field: 'password' });
    expect(stepForSignUpError({ message: 'phone must use international format' })).toMatchObject({ step: 'personal' });
    expect(stepForSignUpError({ code: 'over_email_send_rate_limit' })).toMatchObject({ step: 'consent' });
    expect(stepForSignUpError(new Error('boom')).message).not.toMatch(/boom/);
  });

  test('copy never uses forbidden role words', () => {
    expect(Object.values(signUpStepTitles).join(' ')).not.toMatch(/\b(profesional|empleado)(es|s)?\b/i);
  });
});

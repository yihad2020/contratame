import type { RegistrationInput, ValidationErrors } from '@/modules/auth/validation';
import { boliviaPhoneError } from '@/modules/auth/bolivia-phone';
import { normalizePhone, validateProfileInput } from '@/modules/auth/validation';

/**
 * IMP-032 / RF-177. Multi-step sign-up:
 * Bienvenida → Datos de acceso → Información personal → Foto de perfil →
 * Seguridad y aceptación → Creando tu cuenta → Cuenta creada.
 */
export const signUpSteps = ['welcome', 'access', 'personal', 'photo', 'consent', 'creating', 'created'] as const;
export type SignUpStep = (typeof signUpSteps)[number];

export const signUpStepTitles: Record<SignUpStep, string> = {
  welcome: 'Bienvenida',
  access: 'Datos de acceso',
  personal: 'Información personal',
  photo: 'Foto de perfil',
  consent: 'Seguridad y aceptación',
  creating: 'Creando tu cuenta',
  created: 'Cuenta creada',
};

/** Steps the user fills in; shown as "Paso n de 4". */
const FORM_STEPS: SignUpStep[] = ['access', 'personal', 'photo', 'consent'];

export function stepProgress(step: SignUpStep): { index: number; total: number } | null {
  const index = FORM_STEPS.indexOf(step);
  return index === -1 ? null : { index: index + 1, total: FORM_STEPS.length };
}

export function nextStep(step: SignUpStep): SignUpStep {
  const index = signUpSteps.indexOf(step);
  return signUpSteps[Math.min(index + 1, signUpSteps.length - 1)];
}

/** Back never leaves "creating"/"created" and stops at the welcome step. */
export function previousStep(step: SignUpStep): SignUpStep | null {
  if (step === 'welcome' || step === 'creating' || step === 'created') return null;
  return signUpSteps[signUpSteps.indexOf(step) - 1];
}

export const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

export function validateAccessStep(form: Pick<RegistrationInput, 'email' | 'password' | 'passwordConfirmation'>): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Ingresa un correo válido.';
  if (form.password.length < 8) errors.password = 'La contraseña debe tener al menos 8 caracteres.';
  else if (form.password.trim() !== form.password) errors.password = 'La contraseña no puede empezar ni terminar con espacios.';
  if (form.password !== form.passwordConfirmation) errors.passwordConfirmation = 'Las contraseñas no coinciden.';
  return errors;
}

export function validatePersonalStep(form: Pick<RegistrationInput, 'firstName' | 'lastName' | 'phone'>): ValidationErrors {
  const checked = validateProfileInput({ ...form, phone: normalizePhone(form.phone) ?? '' });
  const errors: ValidationErrors = checked.ok ? {} : { ...checked.errors };
  const phoneError = boliviaPhoneError(form.phone);
  if (phoneError) errors.phone = phoneError;
  return errors;
}

export function validateStep(step: SignUpStep, form: RegistrationInput, accepted: boolean): { errors: ValidationErrors; consent?: string } {
  if (step === 'access') return { errors: validateAccessStep(form) };
  if (step === 'personal') return { errors: validatePersonalStep(form) };
  if (step === 'consent' && !accepted) return { errors: {}, consent: 'Para crear tu cuenta debes aceptar los Términos y la Política de privacidad.' };
  return { errors: {} };
}

export function hasErrors(result: { errors: ValidationErrors; consent?: string }) {
  return Object.values(result.errors).some(Boolean) || Boolean(result.consent);
}

/** Which step owns a server-side sign-up error, so the user lands where they can fix it. */
export function stepForSignUpError(error: unknown): { step: SignUpStep; field?: keyof RegistrationInput; message: string } {
  const detail = error && typeof error === 'object' ? error as { code?: unknown; message?: unknown } : {};
  const code = typeof detail.code === 'string' ? detail.code : '';
  const message = typeof detail.message === 'string' ? detail.message : '';
  if (code === 'user_already_exists' || code === 'email_exists' || /already registered|already exists/i.test(message)) {
    return { step: 'access', field: 'email', message: 'Ya existe una cuenta con este correo. Inicia sesión o usa otro correo.' };
  }
  if (code === 'weak_password' || /password/i.test(message) && /weak|short|least/i.test(message)) {
    return { step: 'access', field: 'password', message: 'Elige una contraseña más segura.' };
  }
  if (code === 'email_address_invalid' || /invalid.*email|email.*invalid/i.test(message)) {
    return { step: 'access', field: 'email', message: 'Revisa tu correo electrónico.' };
  }
  if (/phone|first_name|last_name/i.test(message)) {
    return { step: 'personal', message: 'Revisa tu información personal.' };
  }
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || /rate limit/i.test(message)) {
    return { step: 'consent', message: 'Se hicieron demasiados intentos. Espera unos minutos e inténtalo de nuevo.' };
  }
  if (/network|fetch|timeout/i.test(message)) {
    return { step: 'consent', message: 'No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.' };
  }
  return { step: 'consent', message: 'No pudimos crear la cuenta. Inténtalo de nuevo.' };
}

import type { AppIconName } from '@/components/ui/AppIcon';

export type ProfileMenuRow = {
  key: string;
  icon: AppIconName;
  title: string;
  subtitle: string;
  href: string;
};

export type ProfileMenuGroup = {
  key: string;
  label: string;
  rows: ProfileMenuRow[];
};

/**
 * Navigation rows of "Mi perfil". The legacy paid-certification entry was
 * removed (ADR-001 / IMP-025): approval of the worker profile is the free
 * worker verification and is shown in the worker profile status screen.
 */
export const profileMenuGroups: ProfileMenuGroup[] = [
  {
    key: 'work',
    label: 'Trabajo',
    rows: [
      {
        key: 'worker-profile',
        icon: 'briefcase',
        title: 'Perfil laboral',
        subtitle: 'Servicios, disponibilidad, zona, portafolio y verificación gratuita',
        href: '/(app)/worker-onboarding',
      },
    ],
  },
  {
    key: 'activity',
    label: 'Actividad',
    rows: [
      {
        key: 'favorites',
        icon: 'heartOutline',
        title: 'Favoritos',
        subtitle: 'Trabajadores que guardaste',
        href: '/(app)/favorites',
      },
      {
        key: 'reports',
        icon: 'report',
        title: 'Mis reportes',
        subtitle: 'Seguimiento privado de reportes enviados',
        href: '/(app)/reports',
      },
    ],
  },
  {
    key: 'help',
    label: 'Ayuda y soporte',
    rows: [
      {
        key: 'help-center',
        icon: 'help',
        title: 'Centro de ayuda',
        subtitle: 'Preguntas frecuentes, seguridad, emergencias y documentos legales',
        href: '/(app)/help',
      },
      {
        key: 'support-tickets',
        icon: 'chat',
        title: 'Mis consultas',
        subtitle: 'Habla con soporte y revisa sus respuestas',
        href: '/(app)/support',
      },
    ],
  },
];

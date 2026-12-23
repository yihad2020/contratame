export type AdminNavItem = {
  href: string;
  label: string;
};

/**
 * Admin sidebar. The legacy "Certificaciones" entry was removed (ADR-001 /
 * IMP-025): approving a worker profile is the free worker verification.
 */
export const adminNavItems: readonly AdminNavItem[] = [
  { href: '/', label: 'Resumen' },
  { href: '/worker-approvals', label: 'Solicitudes' },
  { href: '/reports', label: 'Reportes' },
  { href: '/booking-cases', label: 'Incidentes' },
  { href: '/support', label: 'Soporte' },
  { href: '/activity', label: 'Actividad' },
];

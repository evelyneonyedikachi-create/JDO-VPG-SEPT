import type { DayOfWeek } from '../../types/lernwoerter';

export const DAY_LABELS: Record<DayOfWeek, { name: string; short: string; theme: string }> = {
  monday: { name: 'Montag', short: 'Mo', theme: 'Addition, Nachbarzehner & Verdoppeln' },
  tuesday: { name: 'Dienstag', short: 'Di', theme: 'Multiplikation, Division & Zahlenmauer' },
  wednesday: { name: 'Mittwoch', short: 'Mi', theme: 'Addition, Multiplikation & Nachbarhunderter' },
  thursday: { name: 'Donnerstag', short: 'Do', theme: 'Subtraktion, Division & Halbieren' },
  friday: { name: 'Freitag', short: 'Fr', theme: 'Addition, Multiplikation & Zahlenmauer' },
  saturday: { name: 'Samstag', short: 'Sa', theme: 'Subtraktion, Division & Verdoppeln' },
};

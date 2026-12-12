/**
 * Shared constant tables. DOM-safe (no Node / sweph imports): the renderer imports this file.
 * Barrel over the unit files in src/shared/constants/ (frozen hub: packages edit their unit file, never this list):
 * - labels: name tables copied verbatim from docs/spec/display.md §2;
 * - tables: astronomical/astrological numeric tables (each cites its spec section);
 * - time: time-input ranges and the historical-zone lists;
 * - display: the display-settings defaults (display §3).
 * Indices: signs 0..11 (Aries = 0), nakshatras 0..26 (Ashvini = 0), weekdays 0..6 (Sunday = 0).
 */
export * from './constants/labels'
export * from './constants/tables'
export * from './constants/time'
export * from './constants/display'

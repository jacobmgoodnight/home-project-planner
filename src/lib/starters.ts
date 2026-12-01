import type { Unit } from './model.ts';

export interface Starter {
  id: string;
  name: string;
  icon: string;
  every: number;
  unit: Unit;
  group: StarterGroup;
  tip: string;
  /** Checked by default in the first-run picker. */
  preselect?: boolean;
}

export const STARTER_GROUPS = ['Air & heating', 'Water', 'Kitchen & laundry', 'Safety', 'Outside & garage'] as const;
export type StarterGroup = (typeof STARTER_GROUPS)[number];

/**
 * Common recurring home jobs. Frequencies are sensible starting points the user can
 * change; equipment manuals always win.
 */
export const STARTERS: readonly Starter[] = [
  {
    id: 'air-filter', name: 'Replace HVAC air filter', icon: '🌬️', every: 1, unit: 'month', group: 'Air & heating', preselect: true,
    tip: 'Write the filter size (like 16×25×1) in the notes so you always buy the right one.',
  },
  {
    id: 'hvac-service', name: 'HVAC tune-up', icon: '🌡️', every: 1, unit: 'year', group: 'Air & heating',
    tip: 'Book a technician before the heating or cooling season gets busy.',
  },
  {
    id: 'fridge-water-filter', name: 'Replace fridge water filter', icon: '💧', every: 4, unit: 'month', group: 'Water', preselect: true,
    tip: 'Note the cartridge model in the notes. Replace it sooner if the water flow slows down.',
  },
  {
    id: 'water-heater', name: 'Flush water heater', icon: '🚿', every: 1, unit: 'year', group: 'Water',
    tip: 'Draining sediment keeps the tank efficient. Check your model’s manual first.',
  },
  {
    id: 'whole-house-filter', name: 'Replace whole-house water filter', icon: '🚰', every: 6, unit: 'month', group: 'Water',
    tip: 'Turn off the water and relieve pressure before opening the housing.',
  },
  {
    id: 'softener-salt', name: 'Check water softener salt', icon: '🧂', every: 1, unit: 'month', group: 'Water',
    tip: 'Top it up when the salt level drops below half the tank.',
  },
  {
    id: 'sump-pump', name: 'Test sump pump', icon: '💦', every: 3, unit: 'month', group: 'Water',
    tip: 'Pour a bucket of water into the pit and make sure the pump switches on.',
  },
  {
    id: 'dishwasher-filter', name: 'Clean dishwasher filter', icon: '🍽️', every: 1, unit: 'month', group: 'Kitchen & laundry',
    tip: 'Twist out the filter at the bottom of the tub and rinse it under warm water.',
  },
  {
    id: 'range-hood-filter', name: 'Clean range hood filter', icon: '🍳', every: 3, unit: 'month', group: 'Kitchen & laundry',
    tip: 'Soak metal filters in hot water with dish soap and baking soda.',
  },
  {
    id: 'fridge-coils', name: 'Vacuum fridge coils', icon: '🧊', every: 6, unit: 'month', group: 'Kitchen & laundry',
    tip: 'Unplug the fridge first. Coils are usually behind the bottom grille or on the back.',
  },
  {
    id: 'washer-clean', name: 'Clean washing machine', icon: '🧼', every: 1, unit: 'month', group: 'Kitchen & laundry',
    tip: 'Run an empty hot cycle with washer cleaner and wipe the door seal.',
  },
  {
    id: 'dryer-vent', name: 'Clean dryer vent', icon: '🧺', every: 1, unit: 'year', group: 'Kitchen & laundry',
    tip: 'This is the duct and outside vent — clean the lint screen after every load too.',
  },
  {
    id: 'smoke-alarms', name: 'Test smoke & CO alarms', icon: '🚨', every: 1, unit: 'month', group: 'Safety',
    tip: 'Press the test button on each alarm. Replace any alarm that is 10 years old.',
  },
  {
    id: 'alarm-batteries', name: 'Replace smoke alarm batteries', icon: '🔋', every: 1, unit: 'year', group: 'Safety',
    tip: 'Skip this one if your alarms have sealed 10-year batteries.',
  },
  {
    id: 'fire-extinguisher', name: 'Check fire extinguishers', icon: '🧯', every: 6, unit: 'month', group: 'Safety',
    tip: 'Make sure the gauge is in the green and the pin and seal are intact.',
  },
  {
    id: 'gutters', name: 'Clean gutters', icon: '🍂', every: 6, unit: 'month', group: 'Outside & garage',
    tip: 'Spring and fall are the usual times. Stay safe on the ladder.',
  },
  {
    id: 'outdoor-faucets', name: 'Winterize outdoor faucets', icon: '❄️', every: 1, unit: 'year', group: 'Outside & garage',
    tip: 'Disconnect hoses and shut off the inside valve before the first freeze.',
  },
  {
    id: 'garage-door', name: 'Test garage door auto-reverse', icon: '🚪', every: 1, unit: 'month', group: 'Outside & garage',
    tip: 'Close the door on a roll of paper towels — it should reverse when it touches it.',
  },
  {
    id: 'lawn-mower', name: 'Service lawn mower', icon: '🌱', every: 1, unit: 'year', group: 'Outside & garage',
    tip: 'Change the oil, sharpen the blade and replace the spark plug before mowing season.',
  },
  {
    id: 'chimney', name: 'Chimney inspection', icon: '🔥', every: 1, unit: 'year', group: 'Outside & garage',
    tip: 'Have it inspected every year if you use the fireplace.',
  },
];

export function findStarter(id: string | undefined): Starter | undefined {
  return id ? STARTERS.find((starter) => starter.id === id) : undefined;
}

/** Icons offered when creating or editing a task. */
export const ICONS: readonly string[] = [
  '🌬️', '💧', '🚿', '🚰', '💦', '🧂', '🌡️', '🔥', '🚨', '🔋', '🧯', '🍽️', '🍳', '🧊', '🧼', '🧺',
  '🍂', '❄️', '🌱', '🚪', '🏠', '🔧', '💡', '🔌', '🧹', '🚗', '🐾', '🌳',
];

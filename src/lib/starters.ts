import type { Feature, Grass, HomeProfile, Task, Unit } from './model.ts';
import { addDays, daysBetween } from './dates.ts';
import { dateForZone } from './zones.ts';
import type { FrostTiming, MonthDay } from './zones.ts';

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
  /** Only suggested when the home profile includes this. */
  needs?: Feature;
  /** Lawn jobs for one grass type (implies needs: 'lawn'). */
  grass?: Grass;
  /** Seasonal job: due every year around this date, on a fixed schedule. */
  season?: MonthDay;
  /** With a known hardiness zone, the date comes from estimated frost days instead. */
  timing?: FrostTiming;
  /** Checklist for a seasonal round-up job. */
  steps?: readonly string[];
}

export const STARTER_GROUPS = ['Seasonal', 'Air & heating', 'Water', 'Kitchen & laundry', 'Safety', 'Lawn', 'Pool', 'Outside & garage'] as const;
export type StarterGroup = (typeof STARTER_GROUPS)[number];

/**
 * Common recurring home jobs. Frequencies are sensible starting points the user can
 * change; equipment manuals always win.
 */
export const STARTERS: readonly Starter[] = [
  {
    id: 'spring-check', name: 'Spring check', icon: '🌷', every: 1, unit: 'year', group: 'Seasonal',
    season: { month: 4, day: 1 },
    tip: 'A quick walk-around after winter. Tick off each step as you go.',
    steps: [
      'Turn on outdoor faucets and check hoses for leaks',
      'Look over the roof and siding for winter damage (from the ground)',
      'Clear gutters and downspouts',
      'Clean window screens and check for tears',
      'Get the AC ready: new filter, clear leaves around the outdoor unit',
      'Check caulking around tubs, sinks and windows',
      'Switch ceiling fans to counterclockwise',
    ],
  },
  {
    id: 'fall-prep', name: 'Fall prep', icon: '🍁', every: 1, unit: 'year', group: 'Seasonal',
    season: { month: 10, day: 1 },
    tip: 'Get the house ready for cold weather before the first freeze.',
    steps: [
      'Disconnect hoses and shut off outdoor faucets',
      'Test the furnace and put in a fresh filter',
      'Check weatherstripping on doors and windows',
      'Clean gutters once the leaves are down',
      'Test smoke and CO alarms',
      'Switch ceiling fans to clockwise',
      'Store patio furniture; add fuel stabilizer to the mower',
    ],
  },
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
    id: 'softener-salt', name: 'Check water softener salt', icon: '🧂', every: 1, unit: 'month', group: 'Water', needs: 'softener',
    tip: 'Top it up when the salt level drops below half the tank.',
  },
  {
    id: 'sump-pump', name: 'Test sump pump', icon: '💦', every: 3, unit: 'month', group: 'Water', needs: 'sump',
    tip: 'Pour a bucket of water into the pit and make sure the pump switches on.',
  },
  {
    id: 'septic', name: 'Inspect & pump septic tank', icon: '🚽', every: 3, unit: 'year', group: 'Water', needs: 'septic',
    tip: 'The EPA suggests an inspection about every 3 years; most tanks need pumping every 3–5.',
  },
  {
    id: 'well-water', name: 'Test well water', icon: '🧪', every: 1, unit: 'year', group: 'Water', needs: 'well',
    tip: 'Test at least yearly for bacteria and nitrates, and after floods or repairs.',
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
    id: 'gutters', name: 'Clean gutters', icon: '🍂', every: 6, unit: 'month', group: 'Outside & garage', needs: 'gutters',
    tip: 'Spring and fall are the usual times. Stay safe on the ladder.',
  },
  {
    id: 'outdoor-faucets', name: 'Winterize outdoor faucets', icon: '❄️', every: 1, unit: 'year', group: 'Outside & garage',
    tip: 'Disconnect hoses and shut off the inside valve before the first freeze.',
  },
  {
    id: 'garage-door', name: 'Test garage door auto-reverse', icon: '🚪', every: 1, unit: 'month', group: 'Outside & garage', needs: 'garage',
    tip: 'Close the door on a roll of paper towels — it should reverse when it touches it.',
  },
  {
    id: 'lawn-mower', name: 'Service lawn mower', icon: '🌱', every: 1, unit: 'year', group: 'Lawn', needs: 'lawn',
    season: { month: 3, day: 1 }, timing: { from: 'spring', days: -30 },
    tip: 'Change the oil, sharpen the blade and replace the spark plug before mowing season.',
  },
  // Cool-season grass (fescue, bluegrass, ryegrass): light spring feeding, main feeding in fall.
  {
    id: 'lawn-cool-preemergent', name: 'Apply crabgrass preventer', icon: '🌼', every: 1, unit: 'year', group: 'Lawn', grass: 'cool',
    season: { month: 3, day: 20 }, timing: { from: 'spring', days: -10 },
    tip: 'Apply when the soil reaches about 55°F — around when forsythia blooms. Shift the date for your area.',
  },
  {
    id: 'lawn-cool-spring', name: 'Spring lawn feeding', icon: '🌿', every: 1, unit: 'year', group: 'Lawn', grass: 'cool',
    season: { month: 5, day: 1 }, timing: { from: 'spring', days: 20 },
    tip: 'Keep it light. Cool-season grass gets its main feeding in the fall, and none in summer heat.',
  },
  {
    id: 'lawn-cool-fall', name: 'Fall lawn feeding', icon: '🌿', every: 1, unit: 'year', group: 'Lawn', grass: 'cool',
    season: { month: 9, day: 5 }, timing: { from: 'fall', days: -50 },
    tip: 'The most important feeding of the year for fescue, bluegrass and ryegrass.',
  },
  {
    id: 'lawn-cool-aerate', name: 'Aerate & overseed lawn', icon: '🌾', every: 1, unit: 'year', group: 'Lawn', grass: 'cool',
    season: { month: 9, day: 15 }, timing: { from: 'fall', days: -40 },
    tip: 'Early fall is best: warm soil and cool nights help new seed take.',
  },
  {
    id: 'lawn-cool-winterizer', name: 'Apply winterizer fertilizer', icon: '🍁', every: 1, unit: 'year', group: 'Lawn', grass: 'cool',
    season: { month: 11, day: 1 }, timing: { from: 'fall', days: 7 },
    tip: 'Late fall, after the last mowing and before the ground freezes.',
  },
  // Warm-season grass (Bermuda, zoysia, St. Augustine, centipede): feed through the growing season.
  {
    id: 'lawn-warm-preemergent', name: 'Apply crabgrass preventer', icon: '🌼', every: 1, unit: 'year', group: 'Lawn', grass: 'warm',
    season: { month: 3, day: 1 }, timing: { from: 'spring', days: -21 },
    tip: 'Apply in late winter, before soil reaches about 55°F. Shift the date for your area.',
  },
  {
    id: 'lawn-warm-spring', name: 'Spring lawn feeding', icon: '🌿', every: 1, unit: 'year', group: 'Lawn', grass: 'warm',
    season: { month: 4, day: 20 }, timing: { from: 'spring', days: 30 },
    tip: 'Wait until the lawn has fully greened up and the soil is about 65°F.',
  },
  {
    id: 'lawn-warm-summer', name: 'Summer lawn feeding', icon: '🌿', every: 1, unit: 'year', group: 'Lawn', grass: 'warm',
    season: { month: 6, day: 20 }, timing: { from: 'spring', days: 90 },
    tip: 'Warm-season grass grows fastest now. Water it in well.',
  },
  {
    id: 'lawn-warm-fall', name: 'Last lawn feeding of the year', icon: '🌿', every: 1, unit: 'year', group: 'Lawn', grass: 'warm',
    season: { month: 9, day: 1 }, timing: { from: 'fall', days: -45 },
    tip: 'Finish feeding about 6 weeks before your first expected frost.',
  },
  {
    id: 'pool-water', name: 'Test pool water', icon: '🏊', every: 1, unit: 'week', group: 'Pool', needs: 'pool',
    tip: 'Check chlorine and pH; most pools aim for a pH of about 7.4–7.6.',
  },
  {
    id: 'pool-filter', name: 'Clean pool filter', icon: '🏊', every: 3, unit: 'month', group: 'Pool', needs: 'pool',
    tip: 'Backwash or rinse the cartridge when the pressure is 8–10 psi above its clean reading.',
  },
  {
    id: 'chimney', name: 'Chimney inspection', icon: '🔥', every: 1, unit: 'year', group: 'Outside & garage', needs: 'fireplace',
    tip: 'Have it inspected every year if you use the fireplace.',
  },
];

export function findStarter(id: string | undefined): Starter | undefined {
  return id ? STARTERS.find((starter) => starter.id === id) : undefined;
}

/** Labels for the home profile questions. */
export const FEATURE_LABELS: Record<Feature, string> = {
  lawn: 'Lawn',
  gutters: 'Gutters',
  garage: 'Garage door opener',
  fireplace: 'Fireplace',
  pool: 'Pool',
  sump: 'Sump pump',
  softener: 'Water softener',
  septic: 'Septic tank',
  well: 'Well water',
};

export const GRASS_LABELS: Record<Grass, { title: string; examples: string }> = {
  cool: { title: 'Cool-season', examples: 'Fescue, bluegrass, ryegrass — most of the northern US' },
  warm: { title: 'Warm-season', examples: 'Bermuda, zoysia, St. Augustine, centipede — the South' },
};

/** The month and day a seasonal suggestion falls on, using the home's zone when known. */
export function seasonMonthDay(starter: Starter, zone?: string): MonthDay | undefined {
  if (!starter.season) return undefined;
  return zone && starter.timing ? dateForZone(starter.timing, zone) : starter.season;
}

/** Areas offered when editing a job (free text is allowed too). */
export const AREAS: readonly string[] = [
  'Air & heating', 'Water', 'Kitchen & laundry', 'Bathroom', 'Safety', 'Lawn', 'Pool', 'Outside & garage', 'Basement', 'Whole house',
];

/** A job's area: its own, else its suggestion's group, else "Other". Seasonal round-ups count as "Whole house". */
export function taskArea(task: Pick<Task, 'area' | 'starterId'>): string {
  if (task.area) return task.area;
  const group = findStarter(task.starterId)?.group;
  return group === 'Seasonal' ? 'Whole house' : (group ?? 'Other');
}

/** Days before a seasonal round-up's date when the home screen starts suggesting it. */
export const SEASONAL_LEAD_DAYS = 30;

/**
 * The seasonal checklist worth suggesting right now: from a month before its date until
 * two weeks after, unless the home already has it or it was dismissed this year.
 */
export function seasonalSuggestion(tasks: readonly Task[], today: string, dismissed: readonly string[]): { starter: Starter; date: string } | undefined {
  const year = today.slice(0, 4);
  for (const starter of STARTERS) {
    if (starter.group !== 'Seasonal' || !starter.season) continue;
    if (tasks.some((task) => task.starterId === starter.id) || dismissed.includes(`${starter.id}:${year}`)) continue;
    const date = `${year}-${String(starter.season.month).padStart(2, '0')}-${String(starter.season.day).padStart(2, '0')}`;
    const days = daysBetween(today, date);
    if (days <= SEASONAL_LEAD_DAYS && days >= -14) return { starter, date };
  }
  return undefined;
}

/** First due date for a seasonal job added from the home-screen card: this year's date, even if just past. */
export function seasonalFirstDate(date: string, today: string): string {
  return date < addDays(today, -14) ? today : date;
}

/** Whether a suggestion applies to a home with this profile. */
export function starterApplies(starter: Starter, profile: HomeProfile | undefined): boolean {
  const features = profile?.features ?? [];
  if (starter.grass) return features.includes('lawn') && profile?.grass === starter.grass;
  if (starter.needs) return features.includes(starter.needs);
  return true;
}

/** Checked by default: the owner's must-haves plus everything tied to what the home has. */
export function starterPreselected(starter: Starter, profile: HomeProfile | undefined): boolean {
  return !!starter.preselect || ((!!starter.needs || !!starter.grass) && starterApplies(starter, profile));
}

/** Icons offered when creating or editing a task. */
export const ICONS: readonly string[] = [
  '🌬️', '💧', '🚿', '🚰', '💦', '🧂', '🌡️', '🔥', '🚨', '🔋', '🧯', '🍽️', '🍳', '🧊', '🧼', '🧺',
  '🍂', '❄️', '🌷', '🌱', '🌿', '🌼', '🌾', '🍁', '🌳', '🏊', '🚽', '🧪', '🚪', '🏠', '🔧', '💡', '🔌', '🧹', '🚗', '🐾', '📦',
];

/** Icons for home info entries. */
export const ITEM_ICONS: readonly string[] = [
  '🏠', '🌡️', '❄️', '🔥', '🚿', '💧', '🧊', '🍽️', '🧺', '🍳', '📺', '🔌', '💡', '🎨', '🚪', '🚗', '🌱', '🏊', '🔧',
];

const FALLBACK_TIME_ZONES = [
  'Africa/Lagos',
  'Africa/Nairobi',
  'America/New_York',
  'Asia/Dubai',
  'Asia/Karachi',
  'Asia/Kathmandu',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Australia/Sydney',
  'Europe/London',
  'UTC',
];

/** Browser-provided IANA zones when available, with a small fallback list. */
export function timezoneOptions(current?: string): string[] {
  const supported = (
    Intl as unknown as { supportedValuesOf?: (key: 'timeZone') => string[] }
  ).supportedValuesOf?.('timeZone');
  const options = supported?.length ? supported : FALLBACK_TIME_ZONES;
  return current && !options.includes(current) ? [current, ...options] : options;
}

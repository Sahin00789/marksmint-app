export type ClassCardColors = {
  card: string;
  header: string;
};

const PALETTES: ClassCardColors[] = [
  { card: 'border-sky-200 bg-sky-50/50', header: 'border-sky-200 bg-sky-100/70' },
  { card: 'border-emerald-200 bg-emerald-50/50', header: 'border-emerald-200 bg-emerald-100/70' },
  { card: 'border-amber-200 bg-amber-50/50', header: 'border-amber-200 bg-amber-100/70' },
  { card: 'border-violet-200 bg-violet-50/50', header: 'border-violet-200 bg-violet-100/70' },
  { card: 'border-rose-200 bg-rose-50/50', header: 'border-rose-200 bg-rose-100/70' },
  { card: 'border-teal-200 bg-teal-50/50', header: 'border-teal-200 bg-teal-100/70' },
  { card: 'border-indigo-200 bg-indigo-50/50', header: 'border-indigo-200 bg-indigo-100/70' },
  { card: 'border-orange-200 bg-orange-50/50', header: 'border-orange-200 bg-orange-100/70' },
  { card: 'border-cyan-200 bg-cyan-50/50', header: 'border-cyan-200 bg-cyan-100/70' },
  { card: 'border-fuchsia-200 bg-fuchsia-50/50', header: 'border-fuchsia-200 bg-fuchsia-100/70' },
];

function hashKey(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function getClassCardColors(key: string | null | undefined): ClassCardColors {
  if (!key) return PALETTES[0]!;
  return PALETTES[hashKey(key) % PALETTES.length]!;
}

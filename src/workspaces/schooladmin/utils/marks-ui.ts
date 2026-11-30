export function evaluationLabel(type: string): string {
  const labels: Record<string, string> = {
    WRITTEN: 'Written',
    ORAL: 'Oral',
    THEORY: 'Theory',
    PRACTICAL: 'Practical',
    INTERNAL: 'Internal',
    TOTAL: 'Total',
    OTHER: 'Other',
  };
  return labels[type] ?? type;
}

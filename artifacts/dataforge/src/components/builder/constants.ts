export const OPERATORS: { value: string; label: string }[] = [
  { value: "equals", label: "equals" },
  { value: "not_equals", label: "not equals" },
  { value: "greater_than", label: "greater than" },
  { value: "less_than", label: "less than" },
  { value: "greater_than_or_equal", label: "greater than or equal" },
  { value: "less_than_or_equal", label: "less than or equal" },
  { value: "between", label: "between" },
  { value: "age_greater_than", label: "age greater than" },
];

export const DOMAIN_COLORS: Record<string, string> = {
  member: "#2563eb",
  claims: "#dc2626",
  provider: "#7c3aed",
  benefits: "#059669",
  product: "#d97706",
};

export function classificationBadge(c?: string | null): string | null {
  if (!c) return null;
  return c;
}

export function formatBytes(bytes?: number | null): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let n = bytes;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(1)} ${units[i]}`;
}

export function formatNumber(n?: number | null): string {
  return (n ?? 0).toLocaleString("en-US");
}

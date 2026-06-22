import type { Extract } from "@workspace/db";
import { findTable } from "./catalog";

const OPERATOR_SQL: Record<string, string> = {
  equals: "=",
  not_equals: "<>",
  greater_than: ">",
  less_than: "<",
  greater_than_or_equal: ">=",
  less_than_or_equal: "<=",
};

function tableShortName(id: string): string {
  const t = findTable(id);
  return t ? t.name : id.split(".").pop() ?? id;
}

function conditionSql(field: string, operator: string, value: string): string {
  if (operator === "between") {
    const [lo, hi] = value.split(",");
    return `${field} BETWEEN '${lo}' AND '${hi}'`;
  }
  if (operator === "age_greater_than") {
    return `DATE_PART('year', AGE(${field})) > ${value}`;
  }
  const op = OPERATOR_SQL[operator] ?? "=";
  const numeric = value !== "" && !Number.isNaN(Number(value));
  const lit =
    numeric || value === "true" || value === "false" ? value : `'${value}'`;
  return `${field} ${op} ${lit}`;
}

export function buildSql(extract: Extract): string {
  const cols = extract.columns ?? [];
  const selectCols =
    cols.length > 0
      ? cols
          .map(
            (c) =>
              `  ${c.table}.${c.column}${c.alias ? ` AS ${c.alias}` : ""}`,
          )
          .join(",\n")
      : "  *";

  const tables = extract.tables ?? [];
  const fromTable =
    tables.length > 0 ? tableShortName(tables[0]) : "member_enrollment";

  let sql = `SELECT\n${selectCols}\nFROM ${fromTable}`;

  for (const j of extract.joins ?? []) {
    sql += `\n${j.joinType} JOIN ${j.rightTable} ON ${j.leftTable}.${j.leftColumn} = ${j.rightTable}.${j.rightColumn}`;
  }

  const groups = extract.ruleGroups ?? [];
  const whereParts: string[] = [];
  for (const g of groups) {
    const conds = (g.conditions ?? [])
      .filter((c) => c.field)
      .map((c) => conditionSql(c.field, c.operator, c.value));
    if (conds.length > 0) {
      whereParts.push(`(${conds.join(` ${g.logic} `)})`);
    }
  }
  if (whereParts.length > 0) {
    sql += `\nWHERE ${whereParts.join("\n  AND ")}`;
  }

  sql += "\nLIMIT 1000;";
  return sql;
}

const SAMPLE_VALUES: Record<string, () => string> = {
  member_id: () => `M${100000 + Math.floor(Math.random() * 899999)}`,
  subscriber_id: () => `S${100000 + Math.floor(Math.random() * 899999)}`,
  provider_id: () => `P${10000 + Math.floor(Math.random() * 89999)}`,
  plan_id: () => `PLN-${1000 + Math.floor(Math.random() * 8999)}`,
  product_id: () => `PRD-${100 + Math.floor(Math.random() * 899)}`,
  claim_id: () => `C${1000000 + Math.floor(Math.random() * 8999999)}`,
  first_name: () => pick(["James", "Maria", "Robert", "Linda", "David", "Aisha"]),
  last_name: () => pick(["Smith", "Garcia", "Johnson", "Nguyen", "Patel", "Brown"]),
  state: () => pick(["NJ", "PA", "DE", "NY", "MD"]),
  gender: () => pick(["M", "F"]),
  coverage_status: () => pick(["active", "termed", "pending"]),
  claim_status: () => pick(["paid", "denied", "pending"]),
  specialty: () => pick(["Cardiology", "Internal Medicine", "Oncology", "Pediatrics"]),
  metal_tier: () => pick(["Bronze", "Silver", "Gold", "Platinum"]),
  line_of_business: () => pick(["Commercial", "Medicare", "Medicaid"]),
};

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function sampleValue(column: string, dataType: string): string {
  if (SAMPLE_VALUES[column]) return SAMPLE_VALUES[column]();
  if (dataType === "decimal")
    return (Math.random() * 12000).toFixed(2);
  if (dataType === "integer")
    return String(Math.floor(Math.random() * 365));
  if (dataType === "date") {
    const y = 2023 + Math.floor(Math.random() * 3);
    const m = 1 + Math.floor(Math.random() * 12);
    const d = 1 + Math.floor(Math.random() * 28);
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  if (dataType === "boolean") return pick(["true", "false"]);
  return pick(["ABC", "value_1", "XYZ", "n/a"]);
}

export function buildPreviewRows(extract: Extract): {
  columns: string[];
  rows: string[][];
} {
  const cols = extract.columns ?? [];
  const header =
    cols.length > 0
      ? cols.map((c) => c.alias || `${c.table}.${c.column}`)
      : ["member_id", "first_name", "last_name", "state", "coverage_status"];

  const definitions =
    cols.length > 0
      ? cols.map((c) => ({ column: c.column, dataType: c.dataType }))
      : [
          { column: "member_id", dataType: "string" },
          { column: "first_name", dataType: "string" },
          { column: "last_name", dataType: "string" },
          { column: "state", dataType: "string" },
          { column: "coverage_status", dataType: "string" },
        ];

  const rows: string[][] = [];
  for (let i = 0; i < 8; i++) {
    rows.push(definitions.map((d) => sampleValue(d.column, d.dataType)));
  }
  return { columns: header, rows };
}

import { findTable, tableId, type CatalogTableDef } from "./catalog";

export type JoinSuggestion = {
  id: string;
  leftTableId: string;
  leftTable: string;
  leftColumn: string;
  rightTableId: string;
  rightTable: string;
  rightColumn: string;
  joinType: string;
  confidence: number;
};

// Known relationship keys in the AmeriHealth model. A column with one of these
// names is a join key; tables sharing a key can be joined on it.
const RELATION_KEYS = [
  "member_id",
  "provider_id",
  "plan_id",
  "product_id",
  "claim_id",
  "benefit_id",
  "subscriber_id",
];

function hasColumn(t: CatalogTableDef, name: string): boolean {
  return t.columns.some((c) => c.name === name);
}

function isPrimaryKey(t: CatalogTableDef, name: string): boolean {
  return t.columns.some((c) => c.name === name && c.isPrimaryKey);
}

export function suggestJoins(tableIds: string[]): JoinSuggestion[] {
  const tables = tableIds
    .map((id) => findTable(id))
    .filter(Boolean) as CatalogTableDef[];

  const suggestions: JoinSuggestion[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < tables.length; i++) {
    for (let j = i + 1; j < tables.length; j++) {
      const left = tables[i];
      const right = tables[j];
      for (const key of RELATION_KEYS) {
        if (hasColumn(left, key) && hasColumn(right, key)) {
          const dedupe = [tableId(left), tableId(right), key].sort().join("|");
          if (seen.has(dedupe)) continue;
          seen.add(dedupe);

          // Higher confidence when one side owns the key as its primary key.
          const pkSide = isPrimaryKey(left, key) || isPrimaryKey(right, key);
          const confidence = pkSide ? 0.98 : 0.82;

          suggestions.push({
            id: dedupe,
            leftTableId: tableId(left),
            leftTable: left.name,
            leftColumn: key,
            rightTableId: tableId(right),
            rightTable: right.name,
            rightColumn: key,
            joinType: "INNER",
            confidence,
          });
        }
      }
    }
  }

  return suggestions.sort((a, b) => b.confidence - a.confidence);
}

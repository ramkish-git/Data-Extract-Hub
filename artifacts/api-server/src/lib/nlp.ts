import { randomUUID } from "node:crypto";
import { findTable, TABLES, tableId, type CatalogTableDef } from "./catalog";

type Condition = {
  id: string;
  field: string;
  operator: string;
  value: string;
  dataType: string | null;
};

function allColumnsFor(tableIds: string[]): {
  field: string;
  dataType: string;
}[] {
  const defs: CatalogTableDef[] =
    tableIds.length > 0
      ? (tableIds
          .map((id) => findTable(id))
          .filter(Boolean) as CatalogTableDef[])
      : TABLES;
  const out: { field: string; dataType: string }[] = [];
  for (const t of defs) {
    for (const c of t.columns) {
      out.push({ field: `${t.name}.${c.name}`, dataType: c.dataType });
    }
  }
  return out;
}

const US_STATES: Record<string, string> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR",
  california: "CA", colorado: "CO", connecticut: "CT", delaware: "DE",
  florida: "FL", georgia: "GA", hawaii: "HI", idaho: "ID",
  illinois: "IL", indiana: "IN", iowa: "IA", kansas: "KS",
  kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD",
  massachusetts: "MA", michigan: "MI", minnesota: "MN", mississippi: "MS",
  missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV",
  "new jersey": "NJ", "new york": "NY", "new mexico": "NM",
  "north carolina": "NC", ohio: "OH", oregon: "OR", pennsylvania: "PA",
  texas: "TX", virginia: "VA", washington: "WA",
};

function newCond(
  field: string,
  operator: string,
  value: string,
  dataType: string | null,
): Condition {
  return { id: randomUUID(), field, operator, value, dataType };
}

function pickField(
  candidates: { field: string; dataType: string }[],
  endsWith: string,
): { field: string; dataType: string } | undefined {
  return candidates.find((c) => c.field.toLowerCase().endsWith(endsWith));
}

/**
 * Deterministic, rules-based natural-language interpreter. It does NOT pretend
 * to be a true LLM, but maps common analyst phrasing in the AmeriHealth domain
 * into structured conditions so the visual rule builder can render them.
 */
export function parseRule(
  text: string,
  tableIds: string[],
): {
  id: string;
  logic: string;
  conditions: Condition[];
  explanation: string;
} {
  const lower = text.toLowerCase();
  const fields = allColumnsFor(tableIds);
  const conditions: Condition[] = [];

  // State detection ("in NJ", "in New Jersey", "members in California").
  // Full names match case-insensitively; abbreviations match only when they
  // appear in uppercase in the original text, so the word "in" is not mistaken
  // for Indiana ("IN").
  for (const [name, abbr] of Object.entries(US_STATES)) {
    const nameRe = new RegExp(`\\b${name}\\b`);
    const abbrRe = new RegExp(`\\b${abbr}\\b`);
    if (nameRe.test(lower) || abbrRe.test(text)) {
      const f = pickField(fields, ".state") ?? { field: "member_enrollment.state", dataType: "string" };
      conditions.push(newCond(f.field, "equals", abbr, "string"));
      break;
    }
  }

  // Active coverage / status
  if (/\bactive\b/.test(lower)) {
    const f = pickField(fields, ".coverage_status") ?? pickField(fields, ".eligibility_status") ?? { field: "member_enrollment.coverage_status", dataType: "string" };
    conditions.push(newCond(f.field, "equals", "active", "string"));
  }
  if (/\b(termed|terminated|inactive)\b/.test(lower)) {
    const f = pickField(fields, ".coverage_status") ?? { field: "member_enrollment.coverage_status", dataType: "string" };
    conditions.push(newCond(f.field, "equals", "termed", "string"));
  }
  if (/\bdenied\b/.test(lower)) {
    const f = pickField(fields, ".claim_status") ?? { field: "medical_claims.claim_status", dataType: "string" };
    conditions.push(newCond(f.field, "equals", "denied", "string"));
  }
  if (/\bpaid\b/.test(lower)) {
    const f = pickField(fields, ".claim_status") ?? { field: "medical_claims.claim_status", dataType: "string" };
    conditions.push(newCond(f.field, "equals", "paid", "string"));
  }

  // Monetary comparisons ("claims over $5000", "paid amount greater than 1000", "under $200")
  const moneyMatch = lower.match(
    /(over|above|greater than|more than|under|below|less than|at least|at most|>=|<=|>|<)\s*\$?\s*([\d,]+(?:\.\d+)?)/,
  );
  if (moneyMatch) {
    const opWord = moneyMatch[1];
    const num = moneyMatch[2].replace(/,/g, "");
    let operator = "greater_than";
    if (/(under|below|less than|<)/.test(opWord)) operator = "less_than";
    else if (/at least|>=/.test(opWord)) operator = "greater_than_or_equal";
    else if (/at most|<=/.test(opWord)) operator = "less_than_or_equal";
    const f =
      pickField(fields, ".billed_amount") ??
      pickField(fields, ".paid_amount") ??
      pickField(fields, ".allowed_amount") ?? { field: "medical_claims.paid_amount", dataType: "decimal" };
    conditions.push(newCond(f.field, operator, num, "decimal"));
  }

  // Year detection ("in 2024", "during 2025")
  const yearMatch = lower.match(/\b(20\d{2})\b/);
  if (yearMatch) {
    const year = yearMatch[1];
    const f =
      pickField(fields, ".service_date") ??
      pickField(fields, ".claim_date") ??
      pickField(fields, ".fill_date") ??
      pickField(fields, ".effective_date") ?? { field: "medical_claims.service_date", dataType: "date" };
    conditions.push(newCond(f.field, "between", `${year}-01-01,${year}-12-31`, "date"));
  }

  // Age / DOB ("over 65", "age over 65", "65 and older")
  const ageMatch = lower.match(/\bage[d]?\s*(over|above|under|below|>=|<=|>|<)?\s*(\d{1,3})\b/) || lower.match(/\b(\d{1,3})\s*(and older|or older|and above)\b/);
  if (ageMatch && /\bage|older|younger\b/.test(lower)) {
    const f = pickField(fields, ".dob") ?? { field: "member_enrollment.dob", dataType: "date" };
    conditions.push(newCond(f.field, "age_greater_than", ageMatch[2] ?? ageMatch[1], "date"));
  }

  // Specialty
  const specialtyMatch = lower.match(/specialt(?:y|ies)?\s+(?:of|is|=)?\s*([a-z ]+?)(?:\s+(?:and|or|with|in)\b|$)/);
  if (specialtyMatch) {
    const f = pickField(fields, ".specialty") ?? { field: "provider.specialty", dataType: "string" };
    conditions.push(newCond(f.field, "equals", specialtyMatch[1].trim(), "string"));
  }

  // Line of business
  if (/\bmedicare\b/.test(lower)) {
    const f = pickField(fields, ".line_of_business") ?? pickField(fields, ".lob") ?? { field: "product.line_of_business", dataType: "string" };
    conditions.push(newCond(f.field, "equals", "Medicare", "string"));
  } else if (/\bmedicaid\b/.test(lower)) {
    const f = pickField(fields, ".line_of_business") ?? pickField(fields, ".lob") ?? { field: "product.line_of_business", dataType: "string" };
    conditions.push(newCond(f.field, "equals", "Medicaid", "string"));
  } else if (/\bcommercial\b/.test(lower)) {
    const f = pickField(fields, ".line_of_business") ?? pickField(fields, ".lob") ?? { field: "product.line_of_business", dataType: "string" };
    conditions.push(newCond(f.field, "equals", "Commercial", "string"));
  }

  // Prior auth
  if (/prior auth/.test(lower)) {
    const f = pickField(fields, ".prior_auth_required") ?? { field: "coverage_rules.prior_auth_required", dataType: "boolean" };
    conditions.push(newCond(f.field, "equals", "true", "boolean"));
  }

  const logic = /\bor\b/.test(lower) && !/\band\b/.test(lower) ? "OR" : "AND";

  // Fallback: if nothing matched, create a starter condition the user can edit.
  if (conditions.length === 0) {
    const f = fields[0] ?? { field: "member_enrollment.member_id", dataType: "string" };
    conditions.push(newCond(f.field, "equals", "", f.dataType));
  }

  const explanation =
    conditions.length > 0
      ? `Interpreted ${conditions.length} condition${conditions.length === 1 ? "" : "s"} combined with ${logic}. Review and adjust fields, operators, and values as needed.`
      : "No conditions detected — add conditions manually.";

  return {
    id: randomUUID(),
    logic,
    conditions,
    explanation,
  };
}

export { tableId };

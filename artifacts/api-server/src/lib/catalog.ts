export type CatalogColumn = {
  name: string;
  dataType: string;
  nullable: boolean;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  description?: string | null;
  classification?: string | null;
};

export type CatalogTableDef = {
  name: string;
  domain: string;
  description: string;
  rowCount: number;
  owner: string;
  updatedAt: string;
  columns: CatalogColumn[];
};

export type DomainDef = {
  name: string;
  label: string;
  description: string;
  color: string;
};

export const CATALOG_NAME = "amerihealth_prod";

export const DOMAINS: DomainDef[] = [
  {
    name: "member",
    label: "Member",
    description:
      "Enrollment, demographics, and eligibility for AmeriHealth members.",
    color: "#2563eb",
  },
  {
    name: "claims",
    label: "Claims",
    description: "Medical, pharmacy, and institutional claims activity.",
    color: "#dc2626",
  },
  {
    name: "provider",
    label: "Provider",
    description: "Provider directory, networks, and locations.",
    color: "#7c3aed",
  },
  {
    name: "benefits",
    label: "Benefits",
    description: "Benefit plans, coverage rules, and cost-sharing.",
    color: "#059669",
  },
  {
    name: "product",
    label: "Product",
    description: "Products, plans, and lines of business.",
    color: "#d97706",
  },
];

function col(
  name: string,
  dataType: string,
  opts: Partial<CatalogColumn> = {},
): CatalogColumn {
  return {
    name,
    dataType,
    nullable: opts.nullable ?? true,
    isPrimaryKey: opts.isPrimaryKey ?? false,
    isForeignKey: opts.isForeignKey ?? false,
    description: opts.description ?? null,
    classification: opts.classification ?? null,
  };
}

export const TABLES: CatalogTableDef[] = [
  // ---- MEMBER ----
  {
    name: "member_enrollment",
    domain: "member",
    description: "Core member enrollment records with coverage spans.",
    rowCount: 2480113,
    owner: "member_data_eng",
    updatedAt: "2026-06-21T04:12:00Z",
    columns: [
      col("member_id", "string", { nullable: false, isPrimaryKey: true, description: "Unique member identifier", classification: "PII" }),
      col("subscriber_id", "string", { isForeignKey: true, classification: "PII" }),
      col("first_name", "string", { classification: "PHI" }),
      col("last_name", "string", { classification: "PHI" }),
      col("dob", "date", { classification: "PHI" }),
      col("gender", "string"),
      col("state", "string", { description: "Member state of residence" }),
      col("zip", "string", { classification: "PII" }),
      col("coverage_status", "string", { description: "active | termed | pending" }),
      col("effective_date", "date"),
      col("term_date", "date"),
      col("plan_id", "string", { isForeignKey: true }),
    ],
  },
  {
    name: "member_demographics",
    domain: "member",
    description: "Extended member demographic and contact attributes.",
    rowCount: 2480113,
    owner: "member_data_eng",
    updatedAt: "2026-06-20T03:50:00Z",
    columns: [
      col("member_id", "string", { nullable: false, isPrimaryKey: true, isForeignKey: true, classification: "PII" }),
      col("race", "string", { classification: "PHI" }),
      col("ethnicity", "string", { classification: "PHI" }),
      col("language", "string"),
      col("phone", "string", { classification: "PII" }),
      col("email", "string", { classification: "PII" }),
      col("address_line1", "string", { classification: "PII" }),
      col("city", "string"),
      col("state", "string"),
      col("zip", "string", { classification: "PII" }),
    ],
  },
  {
    name: "member_eligibility",
    domain: "member",
    description: "Monthly eligibility and coverage segments per member.",
    rowCount: 18920441,
    owner: "member_data_eng",
    updatedAt: "2026-06-21T05:00:00Z",
    columns: [
      col("eligibility_id", "string", { nullable: false, isPrimaryKey: true }),
      col("member_id", "string", { nullable: false, isForeignKey: true, classification: "PII" }),
      col("plan_id", "string", { isForeignKey: true }),
      col("start_date", "date"),
      col("end_date", "date"),
      col("eligibility_status", "string"),
      col("lob", "string", { description: "Line of business" }),
    ],
  },
  // ---- CLAIMS ----
  {
    name: "medical_claims",
    domain: "claims",
    description: "Adjudicated medical (institutional & professional) claims.",
    rowCount: 64203881,
    owner: "claims_data_eng",
    updatedAt: "2026-06-22T02:15:00Z",
    columns: [
      col("claim_id", "string", { nullable: false, isPrimaryKey: true }),
      col("member_id", "string", { nullable: false, isForeignKey: true, classification: "PII" }),
      col("provider_id", "string", { isForeignKey: true }),
      col("claim_date", "date"),
      col("service_date", "date"),
      col("billed_amount", "decimal"),
      col("allowed_amount", "decimal"),
      col("paid_amount", "decimal"),
      col("claim_status", "string", { description: "paid | denied | pending" }),
      col("diagnosis_code", "string", { classification: "PHI", description: "Primary ICD-10 code" }),
      col("procedure_code", "string", { description: "CPT/HCPCS code" }),
      col("place_of_service", "string"),
    ],
  },
  {
    name: "pharmacy_claims",
    domain: "claims",
    description: "Pharmacy (Rx) claims with NDC-level detail.",
    rowCount: 41882017,
    owner: "claims_data_eng",
    updatedAt: "2026-06-22T02:20:00Z",
    columns: [
      col("rx_claim_id", "string", { nullable: false, isPrimaryKey: true }),
      col("member_id", "string", { nullable: false, isForeignKey: true, classification: "PII" }),
      col("provider_id", "string", { isForeignKey: true }),
      col("ndc_code", "string", { description: "National Drug Code" }),
      col("fill_date", "date"),
      col("days_supply", "integer"),
      col("quantity", "decimal"),
      col("paid_amount", "decimal"),
      col("pharmacy_npi", "string"),
    ],
  },
  {
    name: "claim_lines",
    domain: "claims",
    description: "Service-line detail for medical claims.",
    rowCount: 192847221,
    owner: "claims_data_eng",
    updatedAt: "2026-06-22T02:18:00Z",
    columns: [
      col("claim_line_id", "string", { nullable: false, isPrimaryKey: true }),
      col("claim_id", "string", { nullable: false, isForeignKey: true }),
      col("line_number", "integer"),
      col("procedure_code", "string"),
      col("units", "integer"),
      col("line_billed_amount", "decimal"),
      col("line_paid_amount", "decimal"),
    ],
  },
  // ---- PROVIDER ----
  {
    name: "provider",
    domain: "provider",
    description: "Provider master directory keyed by internal provider id.",
    rowCount: 384210,
    owner: "provider_data_eng",
    updatedAt: "2026-06-19T22:40:00Z",
    columns: [
      col("provider_id", "string", { nullable: false, isPrimaryKey: true }),
      col("npi", "string", { description: "National Provider Identifier" }),
      col("provider_name", "string"),
      col("specialty", "string"),
      col("network_status", "string", { description: "in-network | out-of-network" }),
      col("tax_id", "string", { classification: "PII" }),
    ],
  },
  {
    name: "provider_network",
    domain: "provider",
    description: "Provider participation across networks and tiers.",
    rowCount: 911043,
    owner: "provider_data_eng",
    updatedAt: "2026-06-19T22:42:00Z",
    columns: [
      col("network_id", "string", { nullable: false, isPrimaryKey: true }),
      col("provider_id", "string", { nullable: false, isForeignKey: true }),
      col("network_name", "string"),
      col("tier", "string"),
      col("effective_date", "date"),
    ],
  },
  {
    name: "provider_location",
    domain: "provider",
    description: "Practice locations and contact details for providers.",
    rowCount: 622884,
    owner: "provider_data_eng",
    updatedAt: "2026-06-19T22:44:00Z",
    columns: [
      col("location_id", "string", { nullable: false, isPrimaryKey: true }),
      col("provider_id", "string", { nullable: false, isForeignKey: true }),
      col("address_line1", "string"),
      col("city", "string"),
      col("state", "string"),
      col("zip", "string"),
      col("phone", "string"),
    ],
  },
  // ---- BENEFITS ----
  {
    name: "benefit_plan",
    domain: "benefits",
    description: "Benefit configuration and cost-sharing by plan.",
    rowCount: 48211,
    owner: "benefits_data_eng",
    updatedAt: "2026-06-18T14:05:00Z",
    columns: [
      col("benefit_id", "string", { nullable: false, isPrimaryKey: true }),
      col("plan_id", "string", { nullable: false, isForeignKey: true }),
      col("benefit_category", "string"),
      col("copay", "decimal"),
      col("coinsurance", "decimal"),
      col("deductible", "decimal"),
      col("out_of_pocket_max", "decimal"),
    ],
  },
  {
    name: "coverage_rules",
    domain: "benefits",
    description: "Coverage and authorization rules per benefit.",
    rowCount: 132904,
    owner: "benefits_data_eng",
    updatedAt: "2026-06-18T14:08:00Z",
    columns: [
      col("rule_id", "string", { nullable: false, isPrimaryKey: true }),
      col("benefit_id", "string", { nullable: false, isForeignKey: true }),
      col("service_type", "string"),
      col("prior_auth_required", "boolean"),
      col("limit_amount", "decimal"),
    ],
  },
  // ---- PRODUCT ----
  {
    name: "product",
    domain: "product",
    description: "Product catalog across lines of business and markets.",
    rowCount: 1842,
    owner: "product_data_eng",
    updatedAt: "2026-06-15T09:30:00Z",
    columns: [
      col("product_id", "string", { nullable: false, isPrimaryKey: true }),
      col("product_name", "string"),
      col("product_type", "string", { description: "HMO | PPO | EPO | POS" }),
      col("line_of_business", "string", { description: "Commercial | Medicare | Medicaid" }),
      col("market", "string"),
    ],
  },
  {
    name: "plan",
    domain: "product",
    description: "Plans offered under each product with premium and tier.",
    rowCount: 9421,
    owner: "product_data_eng",
    updatedAt: "2026-06-15T09:32:00Z",
    columns: [
      col("plan_id", "string", { nullable: false, isPrimaryKey: true }),
      col("product_id", "string", { nullable: false, isForeignKey: true }),
      col("plan_name", "string"),
      col("metal_tier", "string", { description: "Bronze | Silver | Gold | Platinum" }),
      col("premium", "decimal"),
      col("effective_year", "integer"),
    ],
  },
];

export function tableId(t: { domain: string; name: string }): string {
  return `${t.domain}.${t.name}`;
}

export function findTable(id: string): CatalogTableDef | undefined {
  return TABLES.find((t) => tableId(t) === id);
}

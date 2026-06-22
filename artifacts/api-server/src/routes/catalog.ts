import { Router, type IRouter } from "express";
import {
  ListDomainsResponse,
  ListTablesResponse,
  ListTablesQueryParams,
  GetTableResponse,
  GetTableParams,
  SuggestJoinsBody,
  SuggestJoinsResponse,
} from "@workspace/api-zod";
import { DOMAINS, TABLES, CATALOG_NAME, tableId, findTable } from "../lib/catalog";
import { suggestJoins } from "../lib/joins";

const router: IRouter = Router();

router.get("/catalog/domains", async (_req, res): Promise<void> => {
  const domains = DOMAINS.map((d) => ({
    id: d.name,
    name: d.name,
    label: d.label,
    description: d.description,
    color: d.color,
    tableCount: TABLES.filter((t) => t.domain === d.name).length,
  }));
  res.json(ListDomainsResponse.parse(domains));
});

router.get("/catalog/tables", async (req, res): Promise<void> => {
  const q = ListTablesQueryParams.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ error: q.error.message });
    return;
  }
  const { domain, search } = q.data;
  let tables = TABLES;
  if (domain) tables = tables.filter((t) => t.domain === domain);
  if (search) {
    const s = search.toLowerCase();
    tables = tables.filter(
      (t) =>
        t.name.toLowerCase().includes(s) ||
        t.description.toLowerCase().includes(s),
    );
  }
  const out = tables.map((t) => ({
    id: tableId(t),
    name: t.name,
    domain: t.domain,
    catalog: CATALOG_NAME,
    schema: t.domain,
    description: t.description,
    rowCount: t.rowCount,
    columnCount: t.columns.length,
    owner: t.owner,
    updatedAt: t.updatedAt,
  }));
  res.json(ListTablesResponse.parse(out));
});

router.get("/catalog/tables/:tableId", async (req, res): Promise<void> => {
  const params = GetTableParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const t = findTable(params.data.tableId);
  if (!t) {
    res.status(404).json({ error: "Table not found" });
    return;
  }
  const detail = {
    id: tableId(t),
    name: t.name,
    domain: t.domain,
    catalog: CATALOG_NAME,
    schema: t.domain,
    description: t.description,
    rowCount: t.rowCount,
    columnCount: t.columns.length,
    owner: t.owner,
    updatedAt: t.updatedAt,
    columns: t.columns.map((c) => ({
      id: `${tableId(t)}.${c.name}`,
      name: c.name,
      dataType: c.dataType,
      nullable: c.nullable,
      isPrimaryKey: c.isPrimaryKey,
      isForeignKey: c.isForeignKey,
      description: c.description,
      classification: c.classification,
    })),
  };
  res.json(GetTableResponse.parse(detail));
});

router.post("/catalog/joins", async (req, res): Promise<void> => {
  const body = SuggestJoinsBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const suggestions = suggestJoins(body.data.tableIds);
  res.json(SuggestJoinsResponse.parse(suggestions));
});

export default router;

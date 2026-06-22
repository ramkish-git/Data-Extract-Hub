import { useMemo, useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import { useListDomains, useListTables } from "@workspace/api-client-react";
import type { CatalogTable } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Database, GripVertical, Plus, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatNumber } from "./constants";

function DraggableTable({
  table,
  selected,
  onAdd,
  color,
}: {
  table: CatalogTable;
  selected: boolean;
  onAdd: () => void;
  color: string;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `catalog:${table.id}`,
    data: { table },
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "group flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm",
        isDragging && "opacity-40",
        selected ? "border-primary/40 bg-primary/5" : "bg-card hover:bg-accent",
      )}
    >
      <button
        type="button"
        className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
        {...listeners}
        {...attributes}
        aria-label={`Drag ${table.name}`}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{table.name}</div>
        <div className="truncate text-xs text-muted-foreground">
          {formatNumber(table.rowCount)} rows · {table.columnCount} cols
        </div>
      </div>
      <button
        type="button"
        onClick={onAdd}
        disabled={selected}
        className="text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:text-primary disabled:opacity-30"
        aria-label={`Add ${table.name}`}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

export function CatalogPanel({
  selectedTableIds,
  onAddTable,
}: {
  selectedTableIds: string[];
  onAddTable: (table: CatalogTable) => void;
}) {
  const [search, setSearch] = useState("");
  const { data: domains = [] } = useListDomains();
  const { data: tables = [], isLoading } = useListTables(
    search ? { search } : undefined,
  );

  const byDomain = useMemo(() => {
    const map = new Map<string, CatalogTable[]>();
    for (const t of tables) {
      const arr = map.get(t.domain) ?? [];
      arr.push(t);
      map.set(t.domain, arr);
    }
    return map;
  }, [tables]);

  return (
    <aside className="flex w-80 shrink-0 flex-col border-r bg-card">
      <div className="border-b p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Database className="h-4 w-4" />
          Data Catalog
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Unity Catalog · amerihealth_prod
        </p>
        <Input
          placeholder="Search tables..."
          className="mt-2 h-8"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="flex-1 space-y-4 overflow-auto p-3">
        {isLoading && (
          <p className="px-1 text-sm text-muted-foreground">Loading tables…</p>
        )}
        {!isLoading && tables.length === 0 && (
          <p className="px-1 text-sm text-muted-foreground">
            No tables match your search.
          </p>
        )}
        {domains.map((domain) => {
          const domainTables = byDomain.get(domain.name) ?? [];
          if (domainTables.length === 0) return null;
          return (
            <div key={domain.id}>
              <div className="mb-1.5 flex items-center gap-2 px-1">
                <Table2 className="h-3.5 w-3.5" style={{ color: domain.color }} />
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {domain.label}
                </span>
                <span className="text-xs text-muted-foreground">
                  ({domainTables.length})
                </span>
              </div>
              <div className="space-y-1">
                {domainTables.map((t) => (
                  <DraggableTable
                    key={t.id}
                    table={t}
                    color={domain.color}
                    selected={selectedTableIds.includes(t.id)}
                    onAdd={() => onAddTable(t)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

import { useDroppable } from "@dnd-kit/core";
import { useGetTable } from "@workspace/api-client-react";
import type { Column, ExtractColumn, JoinSuggestion } from "@workspace/api-client-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link2, Table2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { DOMAIN_COLORS, formatNumber } from "./constants";

function TableCard({
  tableId,
  selectedColumns,
  onToggleColumn,
  onRemove,
}: {
  tableId: string;
  selectedColumns: ExtractColumn[];
  onToggleColumn: (col: Column, table: string, checked: boolean) => void;
  onRemove: () => void;
}) {
  const { data: detail, isLoading } = useGetTable(tableId);
  const domain = tableId.split(".")[0];
  const color = DOMAIN_COLORS[domain] ?? "#64748b";

  const isSelected = (name: string) =>
    selectedColumns.some(
      (c) => c.tableId === tableId && c.column === name,
    );

  return (
    <div className="w-72 shrink-0 overflow-hidden rounded-lg border bg-card shadow-sm">
      <div
        className="flex items-center gap-2 border-b px-3 py-2"
        style={{ borderTopColor: color, borderTopWidth: 3 }}
      >
        <Table2 className="h-4 w-4" style={{ color }} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">
            {detail?.name ?? tableId.split(".")[1]}
          </div>
          {detail && (
            <div className="text-xs text-muted-foreground">
              {formatNumber(detail.rowCount)} rows
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="text-muted-foreground hover:text-destructive"
          aria-label="Remove table"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="max-h-64 overflow-auto p-1">
        {isLoading && (
          <p className="px-2 py-3 text-xs text-muted-foreground">Loading columns…</p>
        )}
        {detail?.columns.map((col) => (
          <label
            key={col.id}
            className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-accent"
          >
            <Checkbox
              checked={isSelected(col.name)}
              onCheckedChange={(v) =>
                onToggleColumn(col, detail.name, v === true)
              }
            />
            <span className="min-w-0 flex-1 truncate font-mono text-xs">
              {col.name}
            </span>
            {col.isPrimaryKey && (
              <Badge variant="outline" className="h-4 px-1 text-[10px]">
                PK
              </Badge>
            )}
            {col.isForeignKey && !col.isPrimaryKey && (
              <Badge variant="outline" className="h-4 px-1 text-[10px]">
                FK
              </Badge>
            )}
            {col.classification && (
              <Badge
                variant="secondary"
                className="h-4 px-1 text-[10px] text-amber-600"
              >
                {col.classification}
              </Badge>
            )}
            <span className="text-[10px] text-muted-foreground">
              {col.dataType}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function BuilderCanvas({
  selectedTableIds,
  selectedColumns,
  joinSuggestions,
  acceptedJoinIds,
  onToggleColumn,
  onRemoveTable,
  onToggleJoin,
}: {
  selectedTableIds: string[];
  selectedColumns: ExtractColumn[];
  joinSuggestions: JoinSuggestion[];
  acceptedJoinIds: string[];
  onToggleColumn: (col: Column, table: string, tableId: string, checked: boolean) => void;
  onRemoveTable: (tableId: string) => void;
  onToggleJoin: (j: JoinSuggestion, accepted: boolean) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: "builder-canvas" });

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border bg-background p-4">
        <h3 className="mb-3 text-sm font-semibold">Selected Tables</h3>
        <div
          ref={setNodeRef}
          className={cn(
            "min-h-[260px] rounded-md border-2 border-dashed p-3 transition",
            isOver ? "border-primary bg-primary/5" : "border-muted",
          )}
        >
          {selectedTableIds.length === 0 ? (
            <div className="flex h-[230px] items-center justify-center text-center text-sm text-muted-foreground">
              Drag tables from the catalog here, or use the + button to add them.
            </div>
          ) : (
            <div className="flex flex-wrap gap-4">
              {selectedTableIds.map((tid) => (
                <TableCard
                  key={tid}
                  tableId={tid}
                  selectedColumns={selectedColumns}
                  onToggleColumn={(col, table, checked) =>
                    onToggleColumn(col, table, tid, checked)
                  }
                  onRemove={() => onRemoveTable(tid)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedTableIds.length >= 2 && (
        <div className="rounded-lg border bg-background p-4">
          <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <Link2 className="h-4 w-4" />
            Suggested Joins
          </h3>
          <p className="mb-3 text-xs text-muted-foreground">
            Auto-detected from shared keys. Toggle the joins to include in your extract.
          </p>
          {joinSuggestions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No join keys shared between the selected tables.
            </p>
          ) : (
            <div className="space-y-2">
              {joinSuggestions.map((j) => {
                const accepted = acceptedJoinIds.includes(j.id);
                return (
                  <div
                    key={j.id}
                    className={cn(
                      "flex items-center gap-3 rounded-md border px-3 py-2 text-sm",
                      accepted ? "border-primary/40 bg-primary/5" : "bg-card",
                    )}
                  >
                    <Badge variant="outline">{j.joinType}</Badge>
                    <span className="font-mono text-xs">
                      {j.leftTable}.{j.leftColumn}
                    </span>
                    <span className="text-muted-foreground">=</span>
                    <span className="font-mono text-xs">
                      {j.rightTable}.{j.rightColumn}
                    </span>
                    <Badge variant="secondary" className="text-[10px]">
                      {Math.round(j.confidence * 100)}% match
                    </Badge>
                    <div className="flex-1" />
                    <Button
                      size="sm"
                      variant={accepted ? "secondary" : "outline"}
                      onClick={() => onToggleJoin(j, !accepted)}
                    >
                      {accepted ? "Added" : "Add join"}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

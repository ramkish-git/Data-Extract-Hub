import type { RuleCondition, RuleGroup } from "@workspace/api-client-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2 } from "lucide-react";
import { OPERATORS } from "./constants";

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function RuleBuilder({
  groups,
  fieldOptions,
  onChange,
}: {
  groups: RuleGroup[];
  fieldOptions: string[];
  onChange: (groups: RuleGroup[]) => void;
}) {
  const updateGroup = (gid: string, patch: Partial<RuleGroup>) => {
    onChange(groups.map((g) => (g.id === gid ? { ...g, ...patch } : g)));
  };

  const updateCondition = (
    gid: string,
    cid: string,
    patch: Partial<RuleCondition>,
  ) => {
    onChange(
      groups.map((g) =>
        g.id === gid
          ? {
              ...g,
              conditions: g.conditions.map((c) =>
                c.id === cid ? { ...c, ...patch } : c,
              ),
            }
          : g,
      ),
    );
  };

  const addCondition = (gid: string) => {
    onChange(
      groups.map((g) =>
        g.id === gid
          ? {
              ...g,
              conditions: [
                ...g.conditions,
                {
                  id: uid(),
                  field: fieldOptions[0] ?? "",
                  operator: "equals",
                  value: "",
                  dataType: "string",
                },
              ],
            }
          : g,
      ),
    );
  };

  const removeCondition = (gid: string, cid: string) => {
    onChange(
      groups.map((g) =>
        g.id === gid
          ? { ...g, conditions: g.conditions.filter((c) => c.id !== cid) }
          : g,
      ),
    );
  };

  const addGroup = () => {
    onChange([
      ...groups,
      { id: uid(), logic: "AND", conditions: [], explanation: null },
    ]);
  };

  const removeGroup = (gid: string) => {
    onChange(groups.filter((g) => g.id !== gid));
  };

  return (
    <div className="space-y-3">
      {groups.length === 0 && (
        <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
          No filter rules yet. Describe a filter in plain English and click
          Auto-build, or add a group manually.
        </p>
      )}

      {groups.map((group, gi) => (
        <div key={group.id} className="rounded-lg border bg-muted/20 p-3">
          <div className="mb-2 flex items-center gap-2">
            {gi > 0 && (
              <Badge variant="outline" className="text-[10px]">
                AND
              </Badge>
            )}
            <span className="text-xs font-medium text-muted-foreground">
              Match
            </span>
            <Select
              value={group.logic}
              onValueChange={(v) => updateGroup(group.id, { logic: v })}
            >
              <SelectTrigger className="h-7 w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="AND">ALL (AND)</SelectItem>
                <SelectItem value="OR">ANY (OR)</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">
              of the following
            </span>
            <div className="flex-1" />
            <button
              type="button"
              onClick={() => removeGroup(group.id)}
              className="text-muted-foreground hover:text-destructive"
              aria-label="Remove group"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2">
            {group.conditions.map((cond) => (
              <div key={cond.id} className="flex flex-wrap items-center gap-2">
                <Select
                  value={cond.field}
                  onValueChange={(v) =>
                    updateCondition(group.id, cond.id, { field: v })
                  }
                >
                  <SelectTrigger className="h-8 w-56">
                    <SelectValue placeholder="Select field" />
                  </SelectTrigger>
                  <SelectContent>
                    {(fieldOptions.includes(cond.field) || !cond.field
                      ? fieldOptions
                      : [cond.field, ...fieldOptions]
                    ).map((f) => (
                      <SelectItem key={f} value={f} className="font-mono text-xs">
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={cond.operator}
                  onValueChange={(v) =>
                    updateCondition(group.id, cond.id, { operator: v })
                  }
                >
                  <SelectTrigger className="h-8 w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {OPERATORS.map((op) => (
                      <SelectItem key={op.value} value={op.value}>
                        {op.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  className="h-8 w-44"
                  placeholder={
                    cond.operator === "between" ? "low,high" : "value"
                  }
                  value={cond.value}
                  onChange={(e) =>
                    updateCondition(group.id, cond.id, {
                      value: e.target.value,
                    })
                  }
                />
                <button
                  type="button"
                  onClick={() => removeCondition(group.id, cond.id)}
                  className="text-muted-foreground hover:text-destructive"
                  aria-label="Remove condition"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="mt-2 h-7"
            onClick={() => addCondition(group.id)}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Add condition
          </Button>

          {group.explanation && (
            <p className="mt-2 text-xs italic text-muted-foreground">
              {group.explanation}
            </p>
          )}
        </div>
      ))}

      <Button variant="outline" size="sm" onClick={addGroup}>
        <Plus className="mr-1 h-4 w-4" />
        Add rule group
      </Button>
    </div>
  );
}

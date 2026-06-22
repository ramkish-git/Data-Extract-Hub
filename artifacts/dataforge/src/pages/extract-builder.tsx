import { useEffect, useMemo, useState } from "react";
import { useParams, useLocation } from "wouter";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  useGetExtract,
  useCreateExtract,
  useUpdateExtract,
  useSuggestJoins,
  useParseRule,
  useRunExtract,
  useSetSchedule,
  usePreviewExtract,
  useListRuns,
  useListConnections,
  getGetExtractQueryKey,
  getPreviewExtractQueryKey,
  getListRunsQueryKey,
} from "@workspace/api-client-react";
import type {
  CatalogTable,
  Column,
  ExtractColumn,
  Join,
  JoinSuggestion,
  RuleGroup,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Save, Play, Wand2, Clock, CheckCircle2, XCircle } from "lucide-react";
import { CatalogPanel } from "@/components/builder/catalog-panel";
import { BuilderCanvas } from "@/components/builder/canvas";
import { RuleBuilder } from "@/components/builder/rule-builder";
import { formatBytes, formatNumber } from "@/components/builder/constants";

export default function ExtractBuilder() {
  const { id } = useParams();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const isNew = !id || id === "new";

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const { data: extract, isLoading } = useGetExtract(id as string, {
    query: { enabled: !isNew, queryKey: getGetExtractQueryKey(id as string) },
  });

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tableIds, setTableIds] = useState<string[]>([]);
  const [columns, setColumns] = useState<ExtractColumn[]>([]);
  const [joins, setJoins] = useState<Join[]>([]);
  const [ruleGroups, setRuleGroups] = useState<RuleGroup[]>([]);
  const [activeTab, setActiveTab] = useState("builder");
  const [nlpText, setNlpText] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);

  // delivery + schedule
  const [format, setFormat] = useState("parquet");
  const [connectionId, setConnectionId] = useState<string>("none");
  const [frequency, setFrequency] = useState("daily");
  const [time, setTime] = useState("02:00");
  const [dayOfWeek, setDayOfWeek] = useState("Monday");
  const [scheduleEnabled, setScheduleEnabled] = useState(false);

  const effectiveId = savedId ?? (isNew ? null : (id as string));

  // hydrate from loaded extract
  useEffect(() => {
    if (!extract) return;
    setName(extract.name);
    setDescription(extract.description);
    setTableIds(extract.tables);
    setColumns(extract.columns);
    setJoins(extract.joins);
    setRuleGroups(extract.ruleGroups);
    if (extract.delivery) {
      setFormat(extract.delivery.format);
      setConnectionId(extract.delivery.connectionId ?? "none");
    }
    if (extract.schedule) {
      setFrequency(extract.schedule.frequency);
      setTime(extract.schedule.time ?? "02:00");
      setDayOfWeek(extract.schedule.dayOfWeek ?? "Monday");
      setScheduleEnabled(extract.schedule.enabled);
    }
  }, [extract]);

  const { data: connections = [] } = useListConnections();
  const suggestJoins = useSuggestJoins();
  const [joinSuggestions, setJoinSuggestions] = useState<JoinSuggestion[]>([]);

  // refresh join suggestions when tables change
  useEffect(() => {
    if (tableIds.length < 2) {
      setJoinSuggestions([]);
      return;
    }
    suggestJoins.mutate(
      { data: { tableIds } },
      { onSuccess: (res) => setJoinSuggestions(res) },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableIds.join(",")]);

  const parseRule = useParseRule();
  const createExtract = useCreateExtract();
  const updateExtract = useUpdateExtract();
  const runExtract = useRunExtract();
  const setSchedule = useSetSchedule();

  const previewQuery = usePreviewExtract(effectiveId as string, {
    query: {
      enabled: Boolean(effectiveId) && activeTab === "preview",
      queryKey: getPreviewExtractQueryKey(effectiveId as string),
    },
  });
  const runsQuery = useListRuns(effectiveId as string, {
    query: {
      enabled: Boolean(effectiveId) && activeTab === "history",
      queryKey: getListRunsQueryKey(effectiveId as string),
    },
  });

  const domains = useMemo(
    () => Array.from(new Set(tableIds.map((t) => t.split(".")[0]))),
    [tableIds],
  );

  const fieldOptions = useMemo(() => {
    return columns.map((c) => `${c.table}.${c.column}`);
  }, [columns]);

  const acceptedJoinIds = useMemo(() => {
    return joinSuggestions
      .filter((s) =>
        joins.some(
          (j) =>
            j.leftTable === s.leftTable &&
            j.rightTable === s.rightTable &&
            j.leftColumn === s.leftColumn,
        ),
      )
      .map((s) => s.id);
  }, [joinSuggestions, joins]);

  function addTable(table: CatalogTable) {
    setTableIds((prev) => (prev.includes(table.id) ? prev : [...prev, table.id]));
  }

  function removeTable(tableId: string) {
    setTableIds((prev) => prev.filter((t) => t !== tableId));
    setColumns((prev) => prev.filter((c) => c.tableId !== tableId));
    setJoins((prev) =>
      prev.filter(
        (j) => j.leftTable !== tableId && j.rightTable !== tableId,
      ),
    );
  }

  function toggleColumn(
    col: Column,
    table: string,
    tableId: string,
    checked: boolean,
  ) {
    setColumns((prev) => {
      if (checked) {
        return [
          ...prev,
          { tableId, table, column: col.name, dataType: col.dataType, alias: null },
        ];
      }
      return prev.filter(
        (c) => !(c.tableId === tableId && c.column === col.name),
      );
    });
  }

  function toggleJoin(s: JoinSuggestion, accepted: boolean) {
    setJoins((prev) => {
      if (accepted) {
        return [
          ...prev,
          {
            leftTable: s.leftTable,
            leftColumn: s.leftColumn,
            rightTable: s.rightTable,
            rightColumn: s.rightColumn,
            joinType: s.joinType,
          },
        ];
      }
      return prev.filter(
        (j) =>
          !(
            j.leftTable === s.leftTable &&
            j.rightTable === s.rightTable &&
            j.leftColumn === s.leftColumn
          ),
      );
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    const { over, active } = event;
    if (over?.id === "builder-canvas") {
      const table = active.data.current?.table as CatalogTable | undefined;
      if (table) addTable(table);
    }
  }

  function handleAutoBuild() {
    if (!nlpText.trim()) return;
    parseRule.mutate(
      { data: { text: nlpText, tableIds } },
      {
        onSuccess: (group) => {
          setRuleGroups((prev) => [...prev, group]);
          setNlpText("");
          toast({
            title: "Rule generated",
            description: group.explanation ?? "Filter conditions created.",
          });
        },
        onError: () =>
          toast({ title: "Could not parse rule", variant: "destructive" }),
      },
    );
  }

  function buildDelivery() {
    return {
      format,
      adlsPath: `abfss://extracts@amerihealthadls.dfs.core.windows.net/${name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_") || "extract"}.${format}`,
      connectionId: connectionId === "none" ? null : connectionId,
    };
  }

  function handleSave(): Promise<string | null> {
    if (!name.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return Promise.resolve(null);
    }
    const payload = {
      name,
      description,
      domains,
      tables: tableIds,
      columns,
      joins,
      ruleGroups,
      delivery: buildDelivery(),
    };
    return new Promise((resolve) => {
      if (effectiveId) {
        updateExtract.mutate(
          { extractId: effectiveId, data: payload },
          {
            onSuccess: () => {
              toast({ title: "Extract saved" });
              resolve(effectiveId);
            },
            onError: () => {
              toast({ title: "Save failed", variant: "destructive" });
              resolve(null);
            },
          },
        );
      } else {
        createExtract.mutate(
          { data: payload },
          {
            onSuccess: (created) => {
              setSavedId(created.id);
              navigate(`/extracts/${created.id}`, { replace: true });
              toast({ title: "Extract created" });
              resolve(created.id);
            },
            onError: () => {
              toast({ title: "Create failed", variant: "destructive" });
              resolve(null);
            },
          },
        );
      }
    });
  }

  async function handleRun() {
    const targetId = await handleSave();
    if (!targetId) return;
    runExtract.mutate(
      { extractId: targetId },
      {
        onSuccess: (run) => {
          toast({
            title: "Extract run complete",
            description: `${formatNumber(run.rowCount)} rows written to ADLS${
              run.sftpDelivered ? " and delivered via SFTP." : "."
            }`,
          });
          setActiveTab("history");
        },
        onError: () =>
          toast({ title: "Run failed", variant: "destructive" }),
      },
    );
  }

  async function handleSaveSchedule() {
    const targetId = await handleSave();
    if (!targetId) return;
    setSchedule.mutate(
      {
        extractId: targetId,
        data: {
          frequency,
          time,
          dayOfWeek: frequency === "weekly" ? dayOfWeek : null,
          enabled: scheduleEnabled,
        },
      },
      {
        onSuccess: (updated) => {
          toast({
            title: "Schedule saved to Tidal",
            description: updated.schedule?.tidalJobId
              ? `Tidal job ${updated.schedule.tidalJobId}`
              : undefined,
          });
        },
        onError: () =>
          toast({ title: "Schedule failed", variant: "destructive" }),
      },
    );
  }

  if (!isNew && isLoading) {
    return (
      <div className="p-8">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const saving = createExtract.isPending || updateExtract.isPending;

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden bg-muted/20">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b bg-card px-4 py-2">
          <div className="min-w-0 flex-1">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Untitled extract"
              className="h-9 max-w-md border-none bg-transparent px-0 text-lg font-bold shadow-none focus-visible:ring-0"
            />
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a description…"
              className="h-6 max-w-xl border-none bg-transparent px-0 text-xs text-muted-foreground shadow-none focus-visible:ring-0"
            />
          </div>
          <Badge variant="outline" className="uppercase">
            {extract?.status ?? "draft"}
          </Badge>
          <Button variant="outline" size="sm" onClick={handleSave} disabled={saving}>
            <Save className="mr-2 h-4 w-4" />
            Save Draft
          </Button>
          <Button
            size="sm"
            className="bg-green-600 text-white hover:bg-green-700"
            onClick={handleRun}
            disabled={runExtract.isPending || saving}
          >
            <Play className="mr-2 h-4 w-4" />
            {runExtract.isPending ? "Running…" : "Run Extract"}
          </Button>
        </header>

        <div className="flex flex-1 overflow-hidden">
          <CatalogPanel selectedTableIds={tableIds} onAddTable={addTable} />

          <main className="flex min-w-0 flex-1 flex-col">
            <Tabs
              value={activeTab}
              onValueChange={setActiveTab}
              className="flex flex-1 flex-col"
            >
              <div className="border-b bg-card px-4 pt-2">
                <TabsList>
                  <TabsTrigger value="builder">Builder</TabsTrigger>
                  <TabsTrigger value="preview">Preview &amp; SQL</TabsTrigger>
                  <TabsTrigger value="schedule">Delivery &amp; Schedule</TabsTrigger>
                  <TabsTrigger value="history">Run History</TabsTrigger>
                </TabsList>
              </div>

              <TabsContent
                value="builder"
                className="m-0 flex-1 space-y-4 overflow-auto p-4"
              >
                <BuilderCanvas
                  selectedTableIds={tableIds}
                  selectedColumns={columns}
                  joinSuggestions={joinSuggestions}
                  acceptedJoinIds={acceptedJoinIds}
                  onToggleColumn={toggleColumn}
                  onRemoveTable={removeTable}
                  onToggleJoin={toggleJoin}
                />

                <div className="rounded-lg border bg-background p-4">
                  <h3 className="mb-1 text-sm font-semibold">Filter Rules</h3>
                  <p className="mb-3 text-xs text-muted-foreground">
                    Describe your filter in plain English, then refine the
                    generated conditions visually.
                  </p>
                  <div className="mb-4 flex gap-2">
                    <Input
                      placeholder='e.g., "active members in NJ with claims over $5000 in 2024"'
                      value={nlpText}
                      onChange={(e) => setNlpText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleAutoBuild();
                      }}
                    />
                    <Button
                      variant="secondary"
                      onClick={handleAutoBuild}
                      disabled={parseRule.isPending}
                    >
                      <Wand2 className="mr-2 h-4 w-4" />
                      Auto-build
                    </Button>
                  </div>
                  <RuleBuilder
                    groups={ruleGroups}
                    fieldOptions={fieldOptions}
                    onChange={setRuleGroups}
                  />
                </div>
              </TabsContent>

              <TabsContent
                value="preview"
                className="m-0 flex-1 overflow-auto p-4"
              >
                {!effectiveId ? (
                  <p className="text-sm text-muted-foreground">
                    Save the extract to generate a preview.
                  </p>
                ) : previewQuery.isLoading ? (
                  <Skeleton className="h-64 w-full" />
                ) : previewQuery.data ? (
                  <div className="space-y-4">
                    <div className="rounded-lg border bg-background p-4">
                      <h3 className="mb-2 text-sm font-semibold">Generated SQL</h3>
                      <pre className="overflow-auto rounded bg-muted p-4 font-mono text-xs">
                        {previewQuery.data.sql}
                      </pre>
                    </div>
                    <div className="rounded-lg border bg-background p-4">
                      <h3 className="mb-2 text-sm font-semibold">
                        Sample Output
                      </h3>
                      <div className="overflow-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              {previewQuery.data.columns.map((c) => (
                                <TableHead key={c} className="font-mono text-xs">
                                  {c}
                                </TableHead>
                              ))}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {previewQuery.data.rows.map((row, ri) => (
                              <TableRow key={ri}>
                                {row.map((cell, ci) => (
                                  <TableCell key={ci} className="font-mono text-xs">
                                    {cell}
                                  </TableCell>
                                ))}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No preview available.
                  </p>
                )}
              </TabsContent>

              <TabsContent
                value="schedule"
                className="m-0 flex-1 overflow-auto p-4"
              >
                <div className="grid max-w-3xl gap-4 md:grid-cols-2">
                  <div className="rounded-lg border bg-background p-4">
                    <h3 className="mb-3 text-sm font-semibold">
                      Delivery (ADLS + SFTP)
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <Label className="text-xs">Output Format</Label>
                        <Select value={format} onValueChange={setFormat}>
                          <SelectTrigger className="mt-1 h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="parquet">Parquet</SelectItem>
                            <SelectItem value="csv">CSV</SelectItem>
                            <SelectItem value="json">JSON</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-xs">SFTP Target Connection</Label>
                        <Select
                          value={connectionId}
                          onValueChange={setConnectionId}
                        >
                          <SelectTrigger className="mt-1 h-8">
                            <SelectValue placeholder="Select a connection" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">
                              ADLS only (no SFTP)
                            </SelectItem>
                            {connections.map((c) => (
                              <SelectItem key={c.id} value={c.id}>
                                {c.name} ({c.host})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border bg-background p-4">
                    <h3 className="mb-3 text-sm font-semibold">
                      Schedule (Tidal)
                    </h3>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs">Enable schedule</Label>
                        <Switch
                          checked={scheduleEnabled}
                          onCheckedChange={setScheduleEnabled}
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Frequency</Label>
                        <Select value={frequency} onValueChange={setFrequency}>
                          <SelectTrigger className="mt-1 h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="hourly">Hourly</SelectItem>
                            <SelectItem value="daily">Daily</SelectItem>
                            <SelectItem value="weekly">Weekly</SelectItem>
                            <SelectItem value="monthly">Monthly</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      {frequency === "weekly" && (
                        <div>
                          <Label className="text-xs">Day of week</Label>
                          <Select value={dayOfWeek} onValueChange={setDayOfWeek}>
                            <SelectTrigger className="mt-1 h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {[
                                "Monday",
                                "Tuesday",
                                "Wednesday",
                                "Thursday",
                                "Friday",
                                "Saturday",
                                "Sunday",
                              ].map((d) => (
                                <SelectItem key={d} value={d}>
                                  {d}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                      {frequency !== "hourly" && (
                        <div>
                          <Label className="text-xs">Time (UTC)</Label>
                          <Input
                            type="time"
                            className="mt-1 h-8"
                            value={time}
                            onChange={(e) => setTime(e.target.value)}
                          />
                        </div>
                      )}
                      {extract?.schedule?.tidalJobId && (
                        <p className="text-xs text-muted-foreground">
                          Tidal job: {extract.schedule.tidalJobId}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
                <Button
                  className="mt-4"
                  onClick={handleSaveSchedule}
                  disabled={setSchedule.isPending}
                >
                  <Clock className="mr-2 h-4 w-4" />
                  Save delivery &amp; schedule
                </Button>
              </TabsContent>

              <TabsContent
                value="history"
                className="m-0 flex-1 overflow-auto p-4"
              >
                {!effectiveId ? (
                  <p className="text-sm text-muted-foreground">
                    Save and run the extract to see run history.
                  </p>
                ) : runsQuery.isLoading ? (
                  <Skeleton className="h-48 w-full" />
                ) : runsQuery.data && runsQuery.data.length > 0 ? (
                  <div className="rounded-lg border bg-background">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Status</TableHead>
                          <TableHead>Started</TableHead>
                          <TableHead>Rows</TableHead>
                          <TableHead>Size</TableHead>
                          <TableHead>ADLS Path</TableHead>
                          <TableHead>SFTP</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {runsQuery.data.map((run) => (
                          <TableRow key={run.id}>
                            <TableCell>
                              <span className="flex items-center gap-1.5">
                                {run.status === "succeeded" ? (
                                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                                ) : (
                                  <XCircle className="h-4 w-4 text-destructive" />
                                )}
                                {run.status}
                              </span>
                            </TableCell>
                            <TableCell className="text-xs">
                              {new Date(run.startedAt).toLocaleString()}
                            </TableCell>
                            <TableCell>{formatNumber(run.rowCount)}</TableCell>
                            <TableCell>{formatBytes(run.fileSizeBytes)}</TableCell>
                            <TableCell className="max-w-xs truncate font-mono text-xs">
                              {run.adlsPath}
                            </TableCell>
                            <TableCell>
                              {run.sftpDelivered ? "Delivered" : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No runs yet.</p>
                )}
              </TabsContent>
            </Tabs>
          </main>
        </div>
      </div>
    </DndContext>
  );
}

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListConnections,
  useCreateConnection,
  useTestConnection,
  useDeleteConnection,
  getListConnectionsQueryKey,
} from "@workspace/api-client-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Plus, Plug, Trash2 } from "lucide-react";

function statusVariant(status: string): {
  className: string;
  label: string;
} {
  switch (status) {
    case "connected":
      return { className: "bg-green-100 text-green-800", label: "connected" };
    case "failed":
      return { className: "bg-red-100 text-red-800", label: "failed" };
    default:
      return { className: "bg-muted text-muted-foreground", label: "untested" };
  }
}

export default function Connections() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: connections, isLoading } = useListConnections();
  const createConnection = useCreateConnection();
  const testConnection = useTestConnection();
  const deleteConnection = useDeleteConnection();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    host: "",
    port: "22",
    username: "",
    remotePath: "/inbound",
    authMethod: "ssh_key",
  });
  const [testingId, setTestingId] = useState<string | null>(null);

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: getListConnectionsQueryKey() });
  }

  function handleCreate() {
    if (!form.name || !form.host || !form.username) {
      toast({ title: "Name, host and username are required", variant: "destructive" });
      return;
    }
    createConnection.mutate(
      {
        data: {
          name: form.name,
          host: form.host,
          port: Number(form.port) || 22,
          username: form.username,
          remotePath: form.remotePath,
          authMethod: form.authMethod,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Connection added" });
          setOpen(false);
          setForm({
            name: "",
            host: "",
            port: "22",
            username: "",
            remotePath: "/inbound",
            authMethod: "ssh_key",
          });
          invalidate();
        },
        onError: () =>
          toast({ title: "Could not add connection", variant: "destructive" }),
      },
    );
  }

  function handleTest(id: string) {
    setTestingId(id);
    testConnection.mutate(
      { connectionId: id },
      {
        onSuccess: (res) => {
          toast({
            title: res.success ? "Connection succeeded" : "Connection failed",
            description: res.message,
            variant: res.success ? undefined : "destructive",
          });
          invalidate();
        },
        onError: () =>
          toast({ title: "Test failed", variant: "destructive" }),
        onSettled: () => setTestingId(null),
      },
    );
  }

  function handleDelete(id: string) {
    deleteConnection.mutate(
      { connectionId: id },
      {
        onSuccess: () => {
          toast({ title: "Connection deleted" });
          invalidate();
        },
        onError: () =>
          toast({ title: "Delete failed", variant: "destructive" }),
      },
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">SFTP Connections</h1>
          <p className="text-muted-foreground">
            Manage delivery targets for your extracts.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Connection
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New SFTP Connection</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label className="text-xs">Name</Label>
                <Input
                  className="mt-1"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Actuarial SFTP"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <Label className="text-xs">Host</Label>
                  <Input
                    className="mt-1"
                    value={form.host}
                    onChange={(e) => setForm({ ...form, host: e.target.value })}
                    placeholder="sftp.example.com"
                  />
                </div>
                <div>
                  <Label className="text-xs">Port</Label>
                  <Input
                    className="mt-1"
                    value={form.port}
                    onChange={(e) => setForm({ ...form, port: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs">Username</Label>
                <Input
                  className="mt-1"
                  value={form.username}
                  onChange={(e) =>
                    setForm({ ...form, username: e.target.value })
                  }
                  placeholder="extract_svc"
                />
              </div>
              <div>
                <Label className="text-xs">Remote Path</Label>
                <Input
                  className="mt-1"
                  value={form.remotePath}
                  onChange={(e) =>
                    setForm({ ...form, remotePath: e.target.value })
                  }
                  placeholder="/inbound/extracts"
                />
              </div>
              <div>
                <Label className="text-xs">Auth Method</Label>
                <Select
                  value={form.authMethod}
                  onValueChange={(v) => setForm({ ...form, authMethod: v })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ssh_key">SSH Key</SelectItem>
                    <SelectItem value="password">Password</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                onClick={handleCreate}
                disabled={createConnection.isPending}
              >
                Add Connection
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Host</TableHead>
              <TableHead>Username</TableHead>
              <TableHead>Remote Path</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  Loading…
                </TableCell>
              </TableRow>
            ) : connections?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  No connections configured.
                </TableCell>
              </TableRow>
            ) : (
              connections?.map((conn) => {
                const s = statusVariant(conn.status);
                return (
                  <TableRow key={conn.id}>
                    <TableCell className="font-medium">{conn.name}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {conn.host}:{conn.port}
                    </TableCell>
                    <TableCell>{conn.username}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {conn.remotePath}
                    </TableCell>
                    <TableCell>
                      <Badge className={s.className} variant="secondary">
                        {s.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleTest(conn.id)}
                        disabled={testingId === conn.id}
                      >
                        <Plug className="mr-1 h-4 w-4" />
                        {testingId === conn.id ? "Testing…" : "Test"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(conn.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

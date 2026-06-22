import React, { useState } from "react";
import { Link } from "wouter";
import { useListExtracts, useCreateExtract } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Search } from "lucide-react";

export default function Extracts() {
  const [search, setSearch] = useState("");
  const { data: extracts, isLoading } = useListExtracts({ search });

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 w-full">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Extracts</h1>
          <p className="text-muted-foreground">Manage and build data extracts.</p>
        </div>
        <Link href="/extracts/new" className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2">
          <Plus className="mr-2 h-4 w-4" />
          Create Extract
        </Link>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search extracts..." 
            className="pl-8" 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="border rounded-md bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Domains</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Last Run</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Loading...</TableCell>
              </TableRow>
            ) : extracts?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No extracts found.</TableCell>
              </TableRow>
            ) : (
              extracts?.map((extract) => (
                <TableRow key={extract.id}>
                  <TableCell className="font-medium">
                    <Link href={`/extracts/${extract.id}`} className="text-primary hover:underline">
                      {extract.name}
                    </Link>
                  </TableCell>
                  <TableCell>{extract.status}</TableCell>
                  <TableCell>{extract.domains.join(", ")}</TableCell>
                  <TableCell>{extract.owner}</TableCell>
                  <TableCell>{extract.lastRunAt ? new Date(extract.lastRunAt).toLocaleString() : "Never"}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

"use client";
import { useMemo, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/app/components/ui/table";
import { Card, CardContent } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Filter, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/app/components/ui/dropdown-menu";
type Row = {
  id: string;
  number: string;
  country: string;
  first: Date | string;
  last: Date | string;
};

export default function UsersTableClient({ rows }: { rows: Row[] }) {
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("all");

  const countries = useMemo(() => {
    const s = new Set<string>();
    rows.forEach(r => s.add(r.country || "Unknown"));
    return ["all", ...Array.from(s).sort()];
  }, [rows]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return rows.filter(r => {
      const matchesQuery = !query || r.number.toLowerCase().includes(query) || (r.country || "").toLowerCase().includes(query);
      const matchesCountry = country === "all" || r.country === country;
      return matchesQuery && matchesCountry;
    });
  }, [rows, q, country]);

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="p-3 border-b border-gray-200 bg-white flex items-center gap-2">
          <Input className="flex-1" placeholder="Search by number or country..." value={q} onChange={(e)=>setQ(e.target.value)} />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary">
                <Filter className="h-4 w-4 mr-2"/> Filters
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-64">
              <DropdownMenuLabel>Country</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={country} onValueChange={setCountry}>
                {countries.map(c => (
                  <DropdownMenuRadioItem key={c} value={c}>{c === 'all' ? 'All countries' : c}</DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="flex justify-end">
                <Button size="sm" variant="ghost" onClick={()=>setCountry('all')}>Reset</Button>
              </DropdownMenuLabel>
            </DropdownMenuContent>
          </DropdownMenu>

          {country !== 'all' ? <Button variant="ghost" onClick={()=>setCountry('all')}><X className="h-4 w-4 mr-1"/>Clear</Button> : null}
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[220px]">Number</TableHead>
              <TableHead>Country</TableHead>
              <TableHead>First message</TableHead>
              <TableHead>Last message</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((r) => (
              <TableRow key={r.id} className="hover:bg-gray-50 cursor-pointer" onClick={()=>{
                window.location.href = `/admin/users/${encodeURIComponent(r.id)}`;
              }}>
                <TableCell className="font-medium text-gray-900">{r.number}</TableCell>
                <TableCell>{r.country}</TableCell>
                <TableCell>{formatDate(new Date(r.first as any))}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <span className="text-gray-900">{formatTime(new Date(r.last as any))}</span>
                    <span className="text-gray-500">{formatDate(new Date(r.last as any))}</span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function formatTime(d: Date) {
  return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
}
function formatDate(d: Date) {
  return `${d.getDate().toString().padStart(2,'0')}.${(d.getMonth()+1).toString().padStart(2,'0')}.${d.getFullYear()}`;
}
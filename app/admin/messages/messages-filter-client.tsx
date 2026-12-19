"use client";
import { useMemo, useState } from "react";
import { Badge } from "@/app/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/app/components/ui/table";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Filter, X } from "lucide-react";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/app/components/ui/dropdown-menu";

export default function MessagesFilterClient({ items }: { items: any[] }) {
  const [q, setQ] = useState("");
  const [directions, setDirections] = useState<string[]>([]); // empty = all
  const [statuses, setStatuses] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return (items || []).filter((m) => {
      const matchesQ = !query || (m.body || "").toLowerCase().includes(query) || String(m.userId).includes(query);
      const matchesDir = directions.length === 0 || directions.includes(m.direction);
      const matchesStatus = statuses.length === 0 || statuses.includes(m.status);
      const matchesType = types.length === 0 || types.includes(m.type);
      return matchesQ && matchesDir && matchesStatus && matchesType;
    });
  }, [items, q, directions, statuses, types]);

  const activeCount = directions.length + statuses.length + types.length;

  function toggle(arr: string[], value: string, setter: (v: string[]) => void) {
    setter(arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value]);
  }
  function clearAll() {
    setDirections([]); setStatuses([]); setTypes([]);
  }

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="p-3 border-b border-gray-200 flex items-center gap-2">
        <Input className="flex-1" placeholder="Search message or user..." value={q} onChange={(e)=>setQ(e.target.value)} />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary">
              <Filter className="h-4 w-4 mr-2" /> Filters {activeCount ? <span className="ml-2 rounded-full bg-gray-900 text-white px-2 py-0.5 text-xs">{activeCount}</span> : null}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64">
            <DropdownMenuLabel>Direction</DropdownMenuLabel>
            <DropdownMenuCheckboxItem checked={directions.includes('in')} onCheckedChange={()=>toggle(directions,'in',setDirections)}>In</DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem checked={directions.includes('out')} onCheckedChange={()=>toggle(directions,'out',setDirections)}>Out</DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Status</DropdownMenuLabel>
            {['received','sent','failed'].map(s => (
              <DropdownMenuCheckboxItem key={s} checked={statuses.includes(s)} onCheckedChange={()=>toggle(statuses,s,setStatuses)}>{s}</DropdownMenuCheckboxItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Type</DropdownMenuLabel>
            {['text','image','document','other'].map(t => (
              <DropdownMenuCheckboxItem key={t} checked={types.includes(t)} onCheckedChange={()=>toggle(types,t,setTypes)}>{t}</DropdownMenuCheckboxItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="flex justify-end">
              <Button size="sm" variant="ghost" onClick={clearAll}>Reset</Button>
            </DropdownMenuLabel>
          </DropdownMenuContent>
        </DropdownMenu>

        {activeCount ? <Button variant="ghost" onClick={clearAll}><X className="h-4 w-4 mr-1"/>Clear</Button> : null}
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Time</TableHead>
            <TableHead>User</TableHead>
            <TableHead>Dir</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Body</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.map((m) => (
            <TableRow key={m._id}>
              <TableCell className="whitespace-nowrap">{new Date(m.timestamp).toLocaleString()}</TableCell>
              <TableCell><a href={`/admin/users/${encodeURIComponent(m.userId)}`} className="text-gray-900 hover:underline">{m.userId}</a></TableCell>
              <TableCell className="uppercase text-gray-500">{m.direction}</TableCell>
              <TableCell className="capitalize">{m.type}</TableCell>
              <TableCell>
                <Badge variant={m.status === 'sent' ? 'secondary' : m.status === 'failed' ? 'destructive' : 'default'}>
                  {m.status}
                </Badge>
              </TableCell>
              <TableCell className="max-w-[520px] truncate text-gray-600">{m.body}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: any }) {
  return (
    <div className="bg-gray-50 rounded-lg border border-gray-200 p-3">
      <div className="text-xs font-medium uppercase tracking-wide text-gray-500 mb-2">{title}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
function FilterCheck({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`px-3 py-1.5 rounded-md text-sm border ${active ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'}`}>{label}</button>
  );
}

"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Props<Row, Key extends string> = {
  columns: { key: Key; label: string }[];
  rows: Row[];
  rowKey: (row: Row) => string | number;
  renderCells: (row: Row) => ReactNode;
  emptyMessage: string;
  sortColumn: Key;
  sortDirection: "asc" | "desc";
  onSort: (key: Key) => void;
  page: number;
  totalPages: number;
  totalRows: number;
  onPageChange: (page: number) => void;
};

export function DataGrid<Row, Key extends string>({ columns, rows, rowKey, renderCells, emptyMessage, sortColumn, sortDirection, onSort, page, totalPages, totalRows, onPageChange }: Props<Row, Key>) {
  return <>
    <div className="mt-6 overflow-hidden rounded-[1.5rem] border border-[color:var(--color-border)]">
      <Table><TableHeader className="bg-[color:var(--color-surface-muted)]"><TableRow>
        {columns.map(({ key, label }) => <TableHead key={key} aria-sort={sortColumn === key ? sortDirection === "asc" ? "ascending" : "descending" : "none"}>
          <Button type="button" variant="ghost" size="sm" className="-ml-3 h-8 px-3 text-xs uppercase tracking-[0.12em] text-[color:var(--color-muted)]" onClick={() => onSort(key)}>{label}{sortColumn !== key ? <ArrowUpDown aria-hidden="true" /> : sortDirection === "asc" ? <ArrowUp aria-hidden="true" /> : <ArrowDown aria-hidden="true" />}</Button>
        </TableHead>)}<TableHead className="text-right">Ações</TableHead>
      </TableRow></TableHeader><TableBody>
        {rows.length === 0 && <TableRow><TableCell colSpan={columns.length + 1} className="py-10 text-center text-[color:var(--color-muted)]">{emptyMessage}</TableCell></TableRow>}
        {rows.map((row, index) => <TableRow key={rowKey(row)} className={index % 2 ? "bg-[color:var(--color-surface-muted)]/70" : "bg-[color:var(--color-surface)]"}>{renderCells(row)}</TableRow>)}
      </TableBody></Table>
    </div>
    {totalRows > 0 && <div className="mt-5 flex justify-end"><Pagination className="mx-0 w-auto"><PaginationContent>
      <PaginationItem><PaginationPrevious disabled={page === 1} onClick={() => onPageChange(page - 1)} /></PaginationItem>
      {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => <PaginationItem key={number}><PaginationLink isActive={number === page} onClick={() => onPageChange(number)}>{number}</PaginationLink></PaginationItem>)}
      <PaginationItem><PaginationNext disabled={page === totalPages} onClick={() => onPageChange(page + 1)} /></PaginationItem>
    </PaginationContent></Pagination></div>}
  </>;
}

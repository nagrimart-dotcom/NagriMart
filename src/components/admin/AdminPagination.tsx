import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';

interface AdminPaginationProps {
  lang: LangCode;
  page: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}

export function AdminPagination({
  lang,
  page,
  totalItems,
  pageSize,
  onPageChange,
}: AdminPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[18px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="font-semibold text-slate-500 dark:text-[#94A3B8] tabular-nums">
        {lang === 'hi'
          ? `${startIdx}–${endIdx} / कुल ${totalItems} आइटम`
          : `Showing ${startIdx}–${endIdx} of ${totalItems}`}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F2EAE0] dark:hover:bg-[#1E2B45] text-[#092558] dark:text-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>{lang === 'hi' ? 'पिछला' : 'Prev'}</span>
        </button>
        <span className="px-3 py-1 rounded-full bg-[#0A2558] dark:bg-[#1B3261] text-white font-bold tabular-nums">
          {safePage} / {totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F2EAE0] dark:hover:bg-[#1E2B45] text-[#092558] dark:text-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <span>{lang === 'hi' ? 'अगला' : 'Next'}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

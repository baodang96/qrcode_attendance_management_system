import React from 'react';

interface PaginationBarProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
  className?: string;
}

function buildPageTokens(currentPage: number, totalPages: number): Array<number | 'ellipsis-left' | 'ellipsis-right'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const tokens: Array<number | 'ellipsis-left' | 'ellipsis-right'> = [1];
  const leftSibling = Math.max(2, currentPage - 1);
  const rightSibling = Math.min(totalPages - 1, currentPage + 1);

  if (leftSibling > 2) {
    tokens.push('ellipsis-left');
  }
  for (let p = leftSibling; p <= rightSibling; p++) {
    tokens.push(p);
  }
  if (rightSibling < totalPages - 1) {
    tokens.push('ellipsis-right');
  }
  tokens.push(totalPages);
  return tokens;
}

/**
 * Thanh phân trang tái sử dụng cho các bảng/danh sách dài (mặc định tối đa 10 mục mỗi trang).
 */
export const PaginationBar: React.FC<PaginationBarProps> = ({
  currentPage,
  totalItems,
  pageSize = 10,
  itemLabel = 'mục',
  onPageChange,
  className = '',
}) => {
  if (totalItems <= 0) {
    return null;
  }

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);
  const tokens = buildPageTokens(safePage, totalPages);

  return (
    <div
      className={`px-5 py-3.5 bg-[#f8fafc] border-t border-iuh-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="text-xs font-semibold text-slate-600">
        Hiển thị <strong className="text-[#022448]">{startItem}–{endItem}</strong> /{' '}
        <strong className="text-[#022448]">{totalItems}</strong> {itemLabel}{' '}
        <span className="text-slate-400 mx-1">•</span>
        <span>
          Trang <strong className="text-[#0055c9]">{safePage}</strong>/{totalPages}
        </span>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              safePage <= 1
                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                : 'bg-white text-[#022448] border-slate-200 hover:border-[#0055c9] hover:text-[#0055c9] cursor-pointer shadow-xs'
            }`}
            aria-label="Trang trước"
          >
            ← Trước
          </button>

          {tokens.map((token) =>
            typeof token === 'number' ? (
              <button
                key={token}
                type="button"
                onClick={() => onPageChange(token)}
                className={`min-w-[32px] h-8 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  token === safePage
                    ? 'bg-[#0055c9] text-white border-[#0055c9] shadow-sm'
                    : 'bg-white text-[#022448] border-slate-200 hover:border-[#0055c9] hover:text-[#0055c9]'
                }`}
              >
                {token}
              </button>
            ) : (
              <span key={token} className="px-1 text-xs font-bold text-slate-400 select-none">
                ...
              </span>
            )
          )}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              safePage >= totalPages
                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                : 'bg-white text-[#022448] border-slate-200 hover:border-[#0055c9] hover:text-[#0055c9] cursor-pointer shadow-xs'
            }`}
            aria-label="Trang sau"
          >
            Sau →
          </button>
        </div>
      )}
    </div>
  );
};

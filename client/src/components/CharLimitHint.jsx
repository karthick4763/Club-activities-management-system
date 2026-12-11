import React from 'react';

export const CharLimitHint = ({ value = '', max }) => {
  const len = String(value || '').length;
  const nearLimit = len >= Math.floor(max * 0.9);

  return (
    <div className="mt-1 flex items-center justify-between text-[10px] font-medium">
      <span className="text-slate-400">Maximum {max} characters</span>
      <span className={nearLimit ? 'text-amber-600 font-bold' : 'text-slate-400'}>
        {len} / {max}
      </span>
    </div>
  );
};

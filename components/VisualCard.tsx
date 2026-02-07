
import React from 'react';
import { GroupedQuotation, Quotation } from '../types';

interface VisualCardProps {
  groupedQuotes: GroupedQuotation[];
}

export const VisualCard: React.FC<VisualCardProps> = ({ groupedQuotes }) => {
  const categories = [
    { key: 'BIG', label: 'AAA(五大行&国股)' },
    { key: 'AAA', label: 'AAA' },
    { key: 'AAplus', label: 'AA+' },
    { key: 'AA_BELOW', label: 'AA及以下' }
  ];

  const tenors = ['1M', '3M', '6M', '9M', '1Y'];

  if (groupedQuotes.length === 0) return (
    <div className="flex items-center justify-center h-64 border-2 border-dashed border-slate-300 rounded-xl bg-white text-slate-400">
      暂无报价数据
    </div>
  );

  return (
    <div id="capture-area" className="bg-white p-1 border-2 border-slate-800 font-sans text-[11px] leading-tight text-slate-900 w-fit min-w-[950px] mx-auto overflow-hidden shadow-2xl">
      {/* Table Header */}
      <div className="bg-slate-100 p-2 border-b-2 border-slate-800 flex justify-between items-center">
        <div>
          <h1 className="text-sm font-bold tracking-tighter">NCD 一级定制更新</h1>
          <p className="text-[9px] text-red-600 font-bold flex items-center gap-2">
            <span>🔴 提价 (↑)</span>
            <span>🟢 降价 (↓)</span>
            <span>🔵 正常</span>
          </p>
        </div>
        <div className="text-right">
          <p className="font-bold">上海国利风格看板</p>
          <p className="text-[9px]">更新时间: {new Date().toLocaleString()}</p>
        </div>
      </div>

      <table className="w-full border-collapse border-b-2 border-slate-800">
        <thead>
          <tr className="bg-slate-50 border-b border-slate-800">
            <th className="border-r border-slate-800 w-28 px-1 py-1">期限 \ 评级</th>
            {categories.map(cat => (
              <th key={cat.key} className="border-r border-slate-800 px-1 py-1 text-center" colSpan={3}>
                {cat.label}
              </th>
            ))}
          </tr>
          <tr className="bg-slate-50 border-b border-slate-800 text-[9px]">
            <th className="border-r border-slate-800"></th>
            {categories.map(cat => (
              <React.Fragment key={cat.key}>
                <th className="border-r border-slate-200 w-28">发行方</th>
                <th className="border-r border-slate-200 w-24">收益率/规模</th>
                <th className="border-r border-slate-800 w-20">备注</th>
              </React.Fragment>
            ))}
          </tr>
        </thead>
        <tbody>
          {tenors.map((tenor) => {
            const group = groupedQuotes.find(g => g.tenor === tenor);
            const maxRows = Math.max(
              ...categories.map(cat => group?.items.filter(i => i.category === (cat.key as any)).length || 0),
              1
            );

            return Array.from({ length: maxRows }).map((_, rowIndex) => (
              <tr key={`${tenor}-${rowIndex}`} className="border-b border-slate-100">
                {rowIndex === 0 ? (
                  <td className="border-r border-slate-800 text-center font-bold align-middle bg-slate-50" rowSpan={maxRows}>
                    <div className="flex flex-col py-2">
                      <span className="text-lg">{tenor}</span>
                      <span className="text-[9px] font-normal text-slate-400 mt-1">到期日</span>
                      <span className="text-[10px] font-bold text-indigo-700">{group?.maturityDate || '--'}</span>
                      <span className="text-[9px] font-normal text-slate-400">{group?.maturityWeekday || '--'}</span>
                    </div>
                  </td>
                ) : null}

                {categories.map(cat => {
                  const item = group?.items.filter(i => i.category === (cat.key as any))[rowIndex];
                  const hasIncrease = item?.yieldRate.includes('↑');
                  const hasDecrease = item?.yieldRate.includes('↓');
                  
                  return (
                    <React.Fragment key={cat.key}>
                      <td className={`border-r border-slate-200 px-2 py-1 truncate max-w-[100px] font-bold ${hasIncrease ? 'text-red-600' : hasDecrease ? 'text-emerald-600' : 'text-slate-800'}`}>
                        {item?.bankName || ''}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-1 text-center whitespace-nowrap">
                        <span className={`font-mono font-black ${hasIncrease ? 'text-red-600' : hasDecrease ? 'text-emerald-600' : 'text-blue-700'}`}>
                          {item?.yieldRate || ''}
                        </span>
                        {item?.volume && (
                          <span className="ml-1 text-[10px] text-slate-500 font-bold bg-slate-50 px-1 rounded ring-1 ring-slate-100">{item.volume}</span>
                        )}
                      </td>
                      <td className="border-r border-slate-800 px-2 py-1 text-[9px] text-slate-400 italic truncate max-w-[70px]">
                        {item?.remarks || ''}
                      </td>
                    </React.Fragment>
                  );
                })}
              </tr>
            ));
          })}
        </tbody>
      </table>
      <div className="p-1 bg-slate-50 text-[8px] text-slate-300 text-right">SYSTEM GENERATED • PROFESSIONAL NCD ENGINE</div>
    </div>
  );
};

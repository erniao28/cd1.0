
import React, { useState, useMemo } from 'react';
import { Quotation, GroupedQuotation, MaturityInfo } from './types';
import { parseQuotations, parseMaturityDates } from './services/geminiService';
import { VisualCard } from './components/VisualCard';

const App: React.FC = () => {
  const [inputText, setInputText] = useState('');
  const [maturityInput, setMaturityInput] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [recognizedQuotes, setRecognizedQuotes] = useState<Partial<Quotation>[]>([]);
  const [allQuotes, setAllQuotes] = useState<Quotation[]>([]);
  const [maturities, setMaturities] = useState<MaturityInfo[]>([]);
  
  // 筛选与排序
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTenor, setSelectedTenor] = useState('ALL');
  const [selectedRating, setSelectedRating] = useState('ALL');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [activeTab, setActiveTab] = useState<'TEXT' | 'IMAGE'>('TEXT');

  const getNextWeekday = () => {
    const today = new Date();
    const day = today.getDay();
    let add = 1;
    if (day === 5) add = 3; 
    else if (day === 6) add = 2; 
    const next = new Date(today.getTime() + add * 24 * 60 * 60 * 1000);
    return '周' + ['日','一','二','三','四','五','六'][next.getDay()];
  };

  const [valueWeekday, setValueWeekday] = useState(getNextWeekday());

  const handleSyncMaturity = async () => {
    if (!maturityInput.trim()) return;
    try {
      const results = await parseMaturityDates(maturityInput);
      setMaturities(results);
      alert('到期日同步成功');
    } catch (e) { alert('同步失败'); }
  };

  const handleParse = async () => {
    if (!inputText.trim()) return;
    setIsParsing(true);
    try {
      const results = await parseQuotations(inputText, valueWeekday);
      setRecognizedQuotes(results);
    } catch (error) { alert('解析失败'); } 
    finally { setIsParsing(false); }
  };

  const handleConfirmAdd = () => {
    const updatedQuotes = [...allQuotes];
    
    recognizedQuotes.forEach(newPart => {
      if (!newPart.bankName || !newPart.yieldRate) return;
      
      const mat = maturities.find(m => m.tenor === newPart.tenor);
      const newYieldValue = parseFloat(newPart.yieldRate.replace(/[^\d.]/g, ''));
      
      // 覆盖逻辑：相同银行、相同期限
      const existingIdx = updatedQuotes.findIndex(q => 
        q.bankName === newPart.bankName && q.tenor === newPart.tenor
      );

      let finalRate = newPart.yieldRate.includes('%') ? newPart.yieldRate : `${newPart.yieldRate}%`;
      finalRate = finalRate.replace(/[↑↓]/g, ''); // 先清理旧箭头

      if (existingIdx > -1) {
        const oldYieldValue = parseFloat(updatedQuotes[existingIdx].yieldRate.replace(/[^\d.]/g, ''));
        if (newYieldValue > oldYieldValue) finalRate += '↑';
        else if (newYieldValue < oldYieldValue) finalRate += '↓';
        
        updatedQuotes[existingIdx] = {
          ...updatedQuotes[existingIdx],
          ...newPart,
          yieldRate: finalRate,
          maturityDate: mat?.date || updatedQuotes[existingIdx].maturityDate,
          maturityWeekday: mat?.weekday || updatedQuotes[existingIdx].maturityWeekday,
        } as Quotation;
      } else {
        updatedQuotes.push({
          ...newPart,
          id: Math.random().toString(36).substr(2, 9),
          yieldRate: finalRate,
          maturityDate: mat?.date || '1970/01/01',
          maturityWeekday: mat?.weekday || '未知',
          remarks: newPart.remarks || '',
          volume: newPart.volume || '',
        } as Quotation);
      }
    });

    setAllQuotes(updatedQuotes);
    setRecognizedQuotes([]);
    setInputText('');
  };

  const handleUpdateQuote = (id: string, field: keyof Quotation, value: string) => {
    setAllQuotes(prev => prev.map(q => q.id === id ? { ...q, [field]: value } : q));
  };

  const filteredQuotes = useMemo(() => {
    let result = [...allQuotes];
    if (searchTerm) result = result.filter(q => q.bankName.includes(searchTerm));
    if (selectedTenor !== 'ALL') result = result.filter(q => q.tenor === selectedTenor);
    if (selectedRating !== 'ALL') result = result.filter(q => q.rating === selectedRating);

    result.sort((a, b) => {
      const valA = parseFloat(a.yieldRate.replace(/[^\d.]/g, '')) || 0;
      const valB = parseFloat(b.yieldRate.replace(/[^\d.]/g, '')) || 0;
      return sortOrder === 'ASC' ? valA - valB : valB - valA;
    });
    return result;
  }, [allQuotes, searchTerm, selectedTenor, selectedRating, sortOrder]);

  const groupedQuotes = useMemo(() => {
    const groups: Record<string, GroupedQuotation> = {};
    const tenorOrder = ['1M', '3M', '6M', '9M', '1Y'];
    filteredQuotes.forEach(q => {
      if (!groups[q.tenor]) {
        groups[q.tenor] = { tenor: q.tenor, maturityDate: q.maturityDate, maturityWeekday: q.maturityWeekday, items: [] };
      }
      groups[q.tenor].items.push(q);
    });
    return tenorOrder.map(t => groups[t]).filter(Boolean);
  }, [filteredQuotes]);

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <header className="bg-white border-b border-slate-200 px-8 py-4 flex justify-between items-center shadow-sm sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-lg text-white font-bold">NCD</div>
          <h1 className="text-xl font-bold text-slate-800">一级 NCD 报价智转系统</h1>
        </div>
        <div className="flex gap-4">
          <div className="bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 flex items-center gap-2 text-xs font-bold">
            <span className="text-slate-400">起息:</span>
            <input value={valueWeekday} onChange={e => setValueWeekday(e.target.value)} className="bg-transparent w-8 text-indigo-600 border-none outline-none" />
          </div>
          <button onClick={() => {
            let text = groupedQuotes.map(g => `(${g.tenor} ${g.maturityDate} ${g.maturityWeekday})\n` + g.items.map(i => `${i.bankName}\t${i.rating}\t${i.weekday}\t${i.tenor}\t${i.yieldRate}\t${i.volume}\t${i.remarks}`).join('\n')).join('\n---\n');
            navigator.clipboard.writeText(text); alert('已复制整单报价');
          }} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold shadow-md hover:bg-indigo-700">复制整单</button>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto p-6 grid grid-cols-12 gap-6">
        {/* 输入侧 */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          <section className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
              <span className="w-1 h-3 bg-orange-400 rounded-full"></span> 1. 到期日基准
            </h2>
            <textarea value={maturityInput} onChange={e => setMaturityInput(e.target.value)} className="w-full h-20 p-3 bg-slate-50 border-none rounded-xl text-xs outline-none focus:ring-1 focus:ring-orange-200" placeholder="复制当日到期日基准..."></textarea>
            <button onClick={handleSyncMaturity} className="w-full mt-2 py-2 bg-orange-50 text-orange-600 rounded-xl text-xs font-bold border border-orange-100">同步基准</button>
          </section>

          <section className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
              <span className="w-1 h-3 bg-indigo-600 rounded-full"></span> 2. 粘贴非标报价
            </h2>
            <textarea value={inputText} onChange={e => setInputText(e.target.value)} className="w-full h-40 p-3 bg-slate-50 border-none rounded-xl text-sm outline-none focus:ring-1 focus:ring-indigo-200" placeholder="工行一年1.65 20e&#10;兴业AAA三个月1.62+ 40e..."></textarea>
            <button disabled={isParsing} onClick={handleParse} className="w-full mt-3 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-100 hover:scale-[1.02] active:scale-95 transition-all">{isParsing ? '识别中...' : 'AI 识别并覆盖'}</button>
          </section>

          {recognizedQuotes.length > 0 && (
            <div className="bg-indigo-50 p-5 rounded-2xl border border-indigo-100 animate-in fade-in slide-in-from-bottom-2">
              <h3 className="text-xs font-bold text-indigo-900 mb-4">待录入列表 (识别结果)</h3>
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {recognizedQuotes.map((q, i) => (
                  <div key={i} className="bg-white p-3 rounded-xl border border-indigo-100 text-xs flex flex-col gap-1 shadow-sm">
                    <div className="flex justify-between font-bold">
                      <input className="w-24 border-b border-slate-50" value={q.bankName} onChange={e => {
                        const n = [...recognizedQuotes]; n[i].bankName = e.target.value; setRecognizedQuotes(n);
                      }} />
                      <input className="w-16 text-right text-indigo-600" value={q.yieldRate} onChange={e => {
                        const n = [...recognizedQuotes]; n[i].yieldRate = e.target.value; setRecognizedQuotes(n);
                      }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>{q.tenor} | {q.volume}</span>
                      <input className="text-right italic w-24" value={q.remarks} onChange={e => {
                        const n = [...recognizedQuotes]; n[i].remarks = e.target.value; setRecognizedQuotes(n);
                      }} placeholder="备注" />
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={handleConfirmAdd} className="w-full mt-4 py-3 bg-emerald-600 text-white rounded-xl font-bold shadow-md hover:bg-emerald-700 transition-all">确认覆盖/录入</button>
            </div>
          )}
        </div>

        {/* 展现侧 */}
        <div className="col-span-12 lg:col-span-8 space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm min-h-[900px] flex flex-col">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-8">
              <div className="flex gap-4 items-center">
                <div className="relative">
                  <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="搜索银行..." className="pl-10 pr-4 py-2 bg-slate-50 border-none rounded-xl text-sm focus:ring-1 focus:ring-indigo-400 outline-none w-48" />
                  <svg className="w-4 h-4 absolute left-3 top-2.5 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" strokeWidth="2" /></svg>
                </div>
                <select value={selectedTenor} onChange={e => setSelectedTenor(e.target.value)} className="px-3 py-2 bg-slate-50 border-none rounded-xl text-xs font-bold outline-none">
                  <option value="ALL">所有期限</option>
                  <option value="1M">1M</option><option value="3M">3M</option><option value="6M">6M</option><option value="9M">9M</option><option value="1Y">1Y</option>
                </select>
                <button onClick={() => setSortOrder(prev => prev === 'ASC' ? 'DESC' : 'ASC')} className="px-3 py-2 bg-slate-50 border-none rounded-xl text-xs font-bold outline-none flex items-center gap-1 hover:bg-slate-100 transition-all">
                  收益率 {sortOrder === 'ASC' ? '↑' : '↓'}
                </button>
              </div>
              <div className="bg-slate-100 p-1 rounded-xl flex shadow-inner">
                <button onClick={() => setActiveTab('TEXT')} className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'TEXT' ? 'bg-white shadow text-indigo-600' : 'text-slate-400'}`}>文本清单</button>
                <button onClick={() => setActiveTab('IMAGE')} className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'IMAGE' ? 'bg-white shadow text-indigo-600' : 'text-slate-400'}`}>图片看板</button>
              </div>
            </div>

            {activeTab === 'TEXT' ? (
              <div className="space-y-8 font-mono">
                {groupedQuotes.map((group, idx) => (
                  <div key={idx} className="border-b border-slate-50 pb-6 last:border-0">
                    <h3 className="text-indigo-600 font-bold text-sm mb-4 flex items-center gap-3">
                      <span>({group.tenor} 到期日 {group.maturityDate} {group.maturityWeekday})</span>
                      <div className="flex-1 h-[1px] bg-slate-100"></div>
                    </h3>
                    <div className="space-y-1">
                      {group.items.map(item => (
                        <div key={item.id} className="grid grid-cols-12 gap-2 items-center py-2 px-3 rounded-xl hover:bg-slate-50 group transition-all">
                          <input className="col-span-3 font-bold bg-transparent outline-none border-b border-transparent focus:border-indigo-100 truncate" value={item.bankName} onChange={e => handleUpdateQuote(item.id, 'bankName', e.target.value)} />
                          <span className="col-span-1 text-[10px] text-slate-300">{item.rating}</span>
                          <input className="col-span-1 text-center bg-transparent outline-none text-slate-400 text-[10px]" value={item.weekday} onChange={e => handleUpdateQuote(item.id, 'weekday', e.target.value)} />
                          <input className={`col-span-2 text-right font-bold outline-none bg-transparent ${item.yieldRate.includes('↑') ? 'text-red-600' : item.yieldRate.includes('↓') ? 'text-emerald-600' : 'text-blue-700'}`} value={item.yieldRate} onChange={e => handleUpdateQuote(item.id, 'yieldRate', e.target.value)} />
                          <input className="col-span-1 text-center font-bold text-slate-400 bg-transparent outline-none text-[10px]" value={item.volume} onChange={e => handleUpdateQuote(item.id, 'volume', e.target.value)} placeholder="规模" />
                          <input className="col-span-3 italic text-slate-300 bg-transparent outline-none text-[10px] truncate" value={item.remarks} onChange={e => handleUpdateQuote(item.id, 'remarks', e.target.value)} placeholder="备注" />
                          <div className="col-span-1 flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all">
                            <button onClick={() => {
                               navigator.clipboard.writeText(`${item.bankName}\t${item.rating}\t${item.tenor}\t${item.yieldRate}\t${item.volume}`);
                               alert('单条已复制');
                            }} className="p-1 hover:text-indigo-600 text-slate-300"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2" strokeWidth="2" /></svg></button>
                            <button onClick={() => setAllQuotes(prev => prev.filter(q => q.id !== item.id))} className="p-1 hover:text-red-500 text-slate-300"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862" strokeWidth="2"/></svg></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {groupedQuotes.length === 0 && <div className="text-center py-20 text-slate-300 italic font-bold">暂无相关报价数据</div>}
              </div>
            ) : (
              <VisualCard groupedQuotes={groupedQuotes} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;

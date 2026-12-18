import React, { useState, useEffect, useCallback } from 'react';
import { CreditCard, RefreshCw, Download, Search, Coins, CheckCircle2, Clock } from 'lucide-react';

export default function TransactionsModule({ user, lang = 'en' }) {
  const [summary, setSummary] = useState({ totalTransactions: 0, completedCount: 0, pendingCount: 0, totalRevenueAed: 0, totalMinutesSold: 0 });
  const [transactions, setTransactions] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const isAr = lang === 'ar';

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/transactions', {
        credentials: 'include',
        headers: { 'x-user-id': user?.id || '' }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSummary(data.summary || {});
        setTransactions(data.transactions || []);
      }
    } catch (_) {}
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const filtered = transactions.filter(tx => {
    if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      String(tx.userEmail || '').toLowerCase().includes(q) ||
      String(tx.userName || '').toLowerCase().includes(q) ||
      String(tx.packageId || '').toLowerCase().includes(q) ||
      String(tx.id || '').toLowerCase().includes(q)
    );
  });

  const handleExportCsv = () => {
    const header = ['ID', 'User', 'Email', 'Package', 'Minutes', 'Amount AED', 'Status', 'Created At'];
    const rows = filtered.map(tx => [
      tx.id || '',
      `"${String(tx.userName || '').replace(/"/g, '""')}"`,
      tx.userEmail || '',
      tx.packageId || '',
      tx.minutes || 0,
      tx.amountAed || 0,
      tx.status || '',
      tx.createdAt || ''
    ].join(','));
    const blob = new Blob(['\uFEFF' + [header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `subtie-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center space-x-2 rtl:space-x-reverse">
            <CreditCard className="w-6 h-6 text-emerald-400" />
            <span>{isAr ? 'المدفوعات وسجل الدقائق' : 'Payments & Minute Ledger'}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isAr ? 'سجل حقيقي لمدفوعات Ziina وتعديلات أرصدة الدقائق' : 'Live Ziina payment intents and admin minute adjustments.'}
          </p>
        </div>

        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <button
            type="button"
            onClick={fetchTransactions}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center space-x-1.5 rtl:space-x-reverse"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-xs font-bold text-white flex items-center space-x-1.5 rtl:space-x-reverse"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* Summary Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-slate-900/70 border border-emerald-500/20">
          <div className="text-[11px] text-slate-400 font-bold">{isAr ? 'إجمالي الإيرادات' : 'Total Revenue'}</div>
          <div className="text-2xl font-black text-emerald-400 mt-1">{summary.totalRevenueAed || 0} AED</div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/70 border border-purple-500/20">
          <div className="text-[11px] text-slate-400 font-bold">{isAr ? 'الدقائق المضافة' : 'Minutes Credited'}</div>
          <div className="text-2xl font-black text-purple-300 mt-1 flex items-center space-x-1.5 rtl:space-x-reverse">
            <Coins className="w-5 h-5 text-amber-400" />
            <span>{summary.totalMinutesSold || 0}</span>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/70 border border-sky-500/20">
          <div className="text-[11px] text-slate-400 font-bold">{isAr ? 'عمليات مكتملة' : 'Completed'}</div>
          <div className="text-2xl font-black text-sky-300 mt-1 flex items-center space-x-1.5 rtl:space-x-reverse">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>{summary.completedCount || 0}</span>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/70 border border-amber-500/20">
          <div className="text-[11px] text-slate-400 font-bold">{isAr ? 'قيد الانتظار' : 'Pending'}</div>
          <div className="text-2xl font-black text-amber-300 mt-1 flex items-center space-x-1.5 rtl:space-x-reverse">
            <Clock className="w-5 h-5 text-amber-400" />
            <span>{summary.pendingCount || 0}</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute top-2.5 left-3 rtl:left-auto rtl:right-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'بحث بالبريد أو المعرف...' : 'Search by email, name, or ID...'}
            className="w-full py-2 pl-9 pr-3 rtl:pl-3 rtl:pr-9 rounded-xl bg-slate-900 border border-purple-500/30 text-xs text-white focus:outline-none focus:border-pink-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="py-2 px-3 rounded-xl bg-slate-900 border border-purple-500/30 text-xs text-white font-bold"
        >
          <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
          <option value="completed">Completed</option>
          <option value="credited">Credited</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-purple-500/20 bg-slate-900/70 overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            {loading ? (isAr ? 'جاري التحميل...' : 'Loading transactions...') : (isAr ? 'لا توجد معاملات مسجلة.' : 'No transactions recorded yet.')}
          </div>
        ) : (
          <table className="w-full text-xs text-left rtl:text-right">
            <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="p-3">{isAr ? 'المستخدم' : 'User'}</th>
                <th className="p-3">{isAr ? 'الباقة / السبب' : 'Package / Reason'}</th>
                <th className="p-3">{isAr ? 'الدقائق' : 'Minutes'}</th>
                <th className="p-3">{isAr ? 'المبلغ' : 'Amount'}</th>
                <th className="p-3">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="p-3">{isAr ? 'التاريخ' : 'Date'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filtered.map((tx, idx) => (
                <tr key={tx.id || idx} className="hover:bg-slate-800/40">
                  <td className="p-3">
                    <div className="font-bold text-white">{tx.userName}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{tx.userEmail}</div>
                  </td>
                  <td className="p-3 text-slate-200">{tx.packageId || tx.reason || '—'}</td>
                  <td className="p-3 font-black text-purple-300">{tx.minutes || 0}</td>
                  <td className="p-3 font-black text-emerald-300">{tx.amountAed || 0} AED</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      tx.status === 'completed' || tx.status === 'credited' ? 'bg-emerald-500/20 text-emerald-300' :
                      tx.status === 'pending' ? 'bg-amber-500/20 text-amber-300' :
                      'bg-rose-500/20 text-rose-300'
                    }`}>
                      {tx.status || 'unknown'}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-[11px] text-slate-400">
                    {tx.createdAt ? new Date(tx.createdAt).toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

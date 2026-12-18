import React, { useState, useEffect, useCallback } from 'react';
import { FileWarning, RefreshCw, Trash2, Search, ShieldOff, Users, Clock, AlertCircle } from 'lucide-react';

export default function LogsAndSessionsModule({ user, lang = 'en' }) {
  const [subTab, setSubTab] = useState('logs'); // 'logs' | 'sessions'
  const [logs, setLogs] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [levelFilter, setLevelFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const isAr = lang === 'ar';

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (levelFilter !== 'all') qs.set('level', levelFilter);
      if (searchQuery.trim()) qs.set('search', searchQuery.trim());
      const res = await fetch(`/api/admin/logs?${qs.toString()}`, {
        credentials: 'include',
        headers: { 'x-user-id': user?.id || '' }
      });
      const data = await res.json();
      if (res.ok && data.success) setLogs(data.logs || []);
    } catch (_) {}
    setLoading(false);
  }, [user?.id, levelFilter, searchQuery]);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/sessions', {
        credentials: 'include',
        headers: { 'x-user-id': user?.id || '' }
      });
      const data = await res.json();
      if (res.ok && data.success) setSessions(data.sessions || []);
    } catch (_) {}
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (subTab === 'logs') fetchLogs();
    else fetchSessions();
  }, [subTab, fetchLogs, fetchSessions]);

  const handleClearLogs = async () => {
    if (!confirm(isAr ? 'هل تريد مسح جميع سجلات النظام؟' : 'Clear all system logs?')) return;
    const res = await fetch('/api/admin/logs', {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'x-user-id': user?.id || '' }
    });
    if (res.ok) {
      setToast(isAr ? 'تم مسح السجلات' : 'Logs cleared');
      setTimeout(() => setToast(''), 2500);
      fetchLogs();
    }
  };

  const handleRevokeSession = async (sessionRef) => {
    const res = await fetch(`/api/admin/sessions/${sessionRef}/revoke`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'x-user-id': user?.id || '' }
    });
    if (res.ok) {
      setToast(isAr ? 'تم إنهاء الجلسة بنجاح' : 'Session revoked');
      setTimeout(() => setToast(''), 2500);
      fetchSessions();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center space-x-2 rtl:space-x-reverse">
            <FileWarning className="w-6 h-6 text-amber-400" />
            <span>{isAr ? 'سجلات النظام والجلسات النشطة' : 'System Logs & Active Sessions'}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isAr ? 'مراقبة حقيقية لأحداث الخادم، الأخطاء، وسحب جلسات الدخول النشطة' : 'Live server audit events, crash logs, and active SQLite user sessions.'}
          </p>
        </div>

        <div className="flex items-center space-x-2 rtl:space-x-reverse bg-slate-900 p-1 rounded-xl border border-purple-500/20">
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition ${subTab === 'logs' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            {isAr ? 'سجلات النظام' : 'System Logs'}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sessions')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition ${subTab === 'sessions' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            {isAr ? 'الجلسات النشطة' : 'Active Sessions'}
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-950/90 border border-emerald-500/40 text-emerald-200 text-xs font-bold">
          {toast}
        </div>
      )}

      {subTab === 'logs' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute top-2.5 left-3 rtl:left-auto rtl:right-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isAr ? 'ابحث في السجلات...' : 'Search logs...'}
                className="w-full py-2 pl-9 pr-3 rtl:pl-3 rtl:pr-9 rounded-xl bg-slate-900 border border-purple-500/30 text-xs text-white focus:outline-none focus:border-pink-500"
              />
            </div>

            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="py-2 px-3 rounded-xl bg-slate-900 border border-purple-500/30 text-xs text-white font-bold"
            >
              <option value="all">{isAr ? 'كل المستويات' : 'All Levels'}</option>
              <option value="info">Info</option>
              <option value="warn">Warn</option>
              <option value="error">Error</option>
            </select>

            <button
              type="button"
              onClick={fetchLogs}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center space-x-1.5 rtl:space-x-reverse"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحديث' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={handleClearLogs}
              className="px-3 py-2 rounded-xl bg-rose-900/60 hover:bg-rose-800 text-xs font-bold text-rose-200 flex items-center space-x-1.5 rtl:space-x-reverse"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'مسح السجلات' : 'Clear Logs'}</span>
            </button>
          </div>

          <div className="rounded-2xl border border-purple-500/20 bg-slate-900/70 overflow-hidden">
            {logs.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                {loading ? (isAr ? 'جاري التحميل...' : 'Loading logs...') : (isAr ? 'لا توجد سجلات مطابقة.' : 'No matching logs found.')}
              </div>
            ) : (
              <div className="divide-y divide-slate-800 max-h-[520px] overflow-y-auto">
                {logs.map((log, i) => (
                  <div key={log.id || i} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-800/40">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center space-x-2 rtl:space-x-reverse">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          log.level === 'error' ? 'bg-rose-500/20 text-rose-300' :
                          log.level === 'warn' ? 'bg-amber-500/20 text-amber-300' :
                          'bg-sky-500/20 text-sky-300'
                        }`}>
                          {log.level || 'info'}
                        </span>
                        <span className="font-mono text-[11px] text-purple-300">{log.category || 'system'}</span>
                      </div>
                      <p className="text-white font-semibold break-words">{log.message}</p>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono shrink-0">
                      {log.timestamp ? new Date(log.timestamp).toLocaleString() : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 flex items-center space-x-2 rtl:space-x-reverse">
              <Users className="w-4 h-4 text-purple-400" />
              <span>{isAr ? `إجمالي الجلسات النشطة: ${sessions.length}` : `Active Sessions: ${sessions.length}`}</span>
            </span>
            <button
              type="button"
              onClick={fetchSessions}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center space-x-1.5 rtl:space-x-reverse"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحديث' : 'Refresh'}</span>
            </button>
          </div>

          <div className="rounded-2xl border border-purple-500/20 bg-slate-900/70 overflow-x-auto">
            {sessions.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400 flex flex-col items-center space-y-2">
                <AlertCircle className="w-6 h-6 text-slate-500" />
                <span>{loading ? (isAr ? 'جاري التحميل...' : 'Loading sessions...') : (isAr ? 'لا توجد جلسات نشطة حالياً.' : 'No active sessions found.')}</span>
              </div>
            ) : (
              <table className="w-full text-xs text-left rtl:text-right">
                <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="p-3">{isAr ? 'المستخدم' : 'User'}</th>
                    <th className="p-3">{isAr ? 'الدور' : 'Role'}</th>
                    <th className="p-3">{isAr ? 'بدأت في' : 'Created'}</th>
                    <th className="p-3">{isAr ? 'تنتهي في' : 'Expires'}</th>
                    <th className="p-3 text-right rtl:text-left">{isAr ? 'إجراء' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {sessions.map(s => (
                    <tr key={s.sessionRef} className="hover:bg-slate-800/40">
                      <td className="p-3">
                        <div className="font-bold text-white">{s.fullName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{s.email}</div>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-500/20 text-purple-300">
                          {s.role}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[11px] text-slate-300">
                        <Clock className="w-3 h-3 inline mr-1" />
                        {new Date(s.createdAt).toLocaleString()}
                      </td>
                      <td className="p-3 font-mono text-[11px] text-slate-400">
                        {new Date(s.expiresAt).toLocaleString()}
                      </td>
                      <td className="p-3 text-right rtl:text-left">
                        <button
                          type="button"
                          onClick={() => handleRevokeSession(s.sessionRef)}
                          className="px-2.5 py-1 rounded-lg bg-rose-900/70 hover:bg-rose-800 text-rose-200 font-bold inline-flex items-center space-x-1 rtl:space-x-reverse"
                        >
                          <ShieldOff className="w-3 h-3" />
                          <span>{isAr ? 'إنهاء' : 'Revoke'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

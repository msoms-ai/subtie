import React, { useState, useEffect } from 'react';
import { X, UserCheck, ShieldCheck, CheckCircle2 } from 'lucide-react';

export default function AssignAuditorModal({ isOpen, onClose, project, currentUser, onAssignedSuccess, lang = 'en' }) {
  const [users, setUsers] = useState([]);
  const [liveProject, setLiveProject] = useState(project || null);
  const [selectedAuditorId, setSelectedAuditorId] = useState('');
  const [auditorEmail, setAuditorEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const isAr = lang === 'ar';
  const isAdmin = currentUser?.role === 'Admin';

  useEffect(() => {
    setLiveProject(project || null);
  }, [project]);

  useEffect(() => {
    if (isOpen && currentUser && project?.id) {
      setError('');
      setMessage('');
      setSelectedAuditorId('');
      setAuditorEmail('');
      fetch(`/api/project/${project.id}?t=${Date.now()}`, {
        credentials: 'include',
        headers: { 'x-user-id': currentUser.id }
      })
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data && data.id && !data.error) {
            setLiveProject(data);
          }
        })
        .catch(() => {});
      if (isAdmin) {
        fetchAvailableUsers();
      }
    }
  }, [isOpen, currentUser, isAdmin, project?.id]);

  const fetchAvailableUsers = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/users', {
        credentials: 'include',
        headers: { 'x-user-id': currentUser.id }
      });
      const data = await res.json();
      if (res.ok && data.users) {
        setUsers(data.users.filter(u => u.isVerified));
      }
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    const payload = isAdmin && selectedAuditorId
      ? { auditorId: selectedAuditorId }
      : { auditorEmail: auditorEmail.trim() };

    if (!payload.auditorId && !payload.auditorEmail) {
      setError(isAr ? 'الرجاء إدخال بريد الإلكتروني أو اختيار مدقق من القائمة.' : 'Please select a user or enter a collaborator email address.');
      return;
    }

    setIsLoading(true);
    setError('');
    setMessage('');

    try {
      const res = await fetch(`/api/project/${project.id}/assign-auditor`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to assign collaborator.');

      if (data.project) setLiveProject(data.project);
      setMessage(data.message);
      setTimeout(() => {
        onAssignedSuccess(data.project);
        onClose();
      }, 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveCollaborator = async () => {
    setIsLoading(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch(`/api/project/${project.id}/assign-auditor`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({ removeAuditor: true })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to remove collaborator.');
      if (data.project) setLiveProject(data.project);
      setMessage(data.message);
      setTimeout(() => {
        onAssignedSuccess(data.project);
        onClose();
      }, 900);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen || !project) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-md glass-panel p-6 sm:p-8 rounded-3xl border border-purple-500/40 space-y-6 shadow-2xl relative" dir={isAr ? 'rtl' : 'ltr'}>
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-6 left-6 rtl:left-auto rtl:right-6 text-slate-300 hover:text-white bg-purple-950 theme-light:bg-purple-800 p-2 rounded-full border border-purple-500/40 transition shadow-md"
        >
          <X className="w-5 h-5 text-white" />
        </button>

        {/* Header */}
        <div className="flex items-center space-x-3 rtl:space-x-reverse pt-2">
          <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-600 to-yellow-500 text-white shadow-lg">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-black text-white theme-light:text-slate-950">
              {isAr ? 'تعيين مدقق جودة للمشروع' : 'Assign Project Auditor'}
            </h3>
            <p className="text-xs text-purple-300 theme-light:text-purple-900 font-bold">
              {project.projectName}
            </p>
          </div>
        </div>

        {/* Alerts */}
        {message && (
          <div className="p-3 rounded-2xl bg-emerald-950/90 border border-emerald-500/50 text-emerald-200 text-xs font-bold flex items-center space-x-2 rtl:space-x-reverse">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div className="p-3 rounded-2xl bg-rose-950/90 border border-rose-500/50 text-rose-200 text-xs font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleAssignSubmit} className="space-y-4">
          {(() => {
            const activeProj = liveProject || project;
            const currentAssignee = activeProj?.auditorName || activeProj?.auditorEmail || '';
            return currentAssignee ? (
              <div className="p-3 rounded-2xl bg-purple-950/70 border border-purple-500/40 flex items-center justify-between gap-2 text-xs">
                <span className="text-purple-200 font-bold truncate">
                  {isAr ? 'المدقق الحالي:' : 'Current Assignee:'} <strong className="text-white">{currentAssignee}</strong>
                </span>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleRemoveCollaborator}
                  className="px-2.5 py-1 rounded-xl bg-rose-900/80 hover:bg-rose-800 text-rose-200 font-black shrink-0 transition"
                >
                  {isAr ? 'إلغاء الصلاحية' : 'Revoke Access'}
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-slate-900/70 border border-slate-700/60 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 font-bold">
                  {isAr ? 'المدقق الحالي:' : 'Current Assignee:'}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-black">
                  {isAr ? 'غير معيّن' : 'Unassigned'}
                </span>
              </div>
            );
          })()}

          {isAdmin && (
            <div>
              <label className="block text-xs font-black text-purple-200 theme-light:text-purple-950 mb-1.5">
                {isAr ? 'اختر مدقق الجودة من القائمة' : 'Select Verified User'}
              </label>
              <select
                value={selectedAuditorId}
                onChange={(e) => { setSelectedAuditorId(e.target.value); if (e.target.value) setAuditorEmail(''); }}
                className="w-full py-3 px-3.5 rounded-2xl bg-purple-950/80 theme-light:bg-purple-100 border border-purple-500/40 text-white theme-light:text-purple-950 text-xs font-bold focus:outline-none focus:border-pink-500 cursor-pointer"
              >
                <option value="">{isAr ? '-- اختر مستخدماً من القائمة --' : '-- Select User --'}</option>
                {users.map(u => (
                  <option key={u.id} value={u.id} className="bg-purple-950 text-white">
                    {u.firstName} {u.lastName} ({u.role}) - {u.email}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-black text-purple-200 theme-light:text-purple-950 mb-1.5">
              {isAdmin
                ? (isAr ? 'أو أدخل البريد الإلكتروني مباشرة' : 'Or invite collaborator by email')
                : (isAr ? 'البريد الإلكتروني للمدقق أو المتعاون (حساب موثّق في Subtie)' : 'Collaborator / Auditor Email (verified Subtie account)')}
            </label>
            <input
              type="email"
              value={auditorEmail}
              onChange={(e) => { setAuditorEmail(e.target.value); if (e.target.value) setSelectedAuditorId(''); }}
              placeholder="collaborator@example.com"
              className="w-full py-3 px-3.5 rounded-2xl bg-purple-950/80 theme-light:bg-purple-100 border border-purple-500/40 text-white theme-light:text-purple-950 text-xs font-bold focus:outline-none focus:border-pink-500"
            />
          </div>

          <div className="flex justify-end space-x-3 rtl:space-x-reverse pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-2xl bg-slate-900 text-slate-300 text-xs font-bold"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isLoading || (!(isAdmin && selectedAuditorId) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(auditorEmail.trim()))}
              className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-amber-600 to-yellow-500 hover:scale-105 disabled:opacity-50 disabled:hover:scale-100 text-white font-black text-xs shadow-lg wizard-white-text transition"
            >
              {isLoading ? (isAr ? 'جاري التعيين...' : 'Assigning...') : (isAr ? 'تأكيد تعيين المدقق' : 'Confirm Assignment')}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}

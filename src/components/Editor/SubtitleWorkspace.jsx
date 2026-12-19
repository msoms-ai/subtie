import React, { useState, useRef, useEffect } from 'react';
import { Save, Download, Upload, CheckCircle2, Circle, Volume2, Film, Layers, ArrowLeft, Languages, Trash2, Clock, MessageSquare, AlertTriangle, X, FileText, Check, Maximize, Minimize, RefreshCcw, Plus, Users, Eye, Cpu, Sparkles, RefreshCw, ChevronUp, Play } from 'lucide-react';
import ReSubtitleModal from './ReSubtitleModal.jsx';
import CharacterMatrix from './CharacterMatrix.jsx';
import VisualSignsMatrix from './VisualSignsMatrix.jsx';

// Timestamp parsing & normalization helpers
function parseTimestampToSeconds(ts) {
  if (!ts) return 0;
  try {
    const clean = String(ts).trim().replace('.', ',');
    const parts = clean.split(',');
    const ms = parts[1] ? parseInt(parts[1].padEnd(3, '0').slice(0, 3), 10) : 0;
    const timeParts = parts[0].split(':');
    let h = 0, m = 0, s = 0;
    if (timeParts.length === 3) {
      h = parseInt(timeParts[0], 10) || 0;
      m = parseInt(timeParts[1], 10) || 0;
      s = parseInt(timeParts[2], 10) || 0;
    } else if (timeParts.length === 2) {
      m = parseInt(timeParts[0], 10) || 0;
      s = parseInt(timeParts[1], 10) || 0;
    } else if (timeParts.length === 1) {
      s = parseInt(timeParts[0], 10) || 0;
    }
    return Math.max(0, h * 3600 + m * 60 + s + (ms / 1000));
  } catch (_) {
    return 0;
  }
}

function formatSecondsToTimestamp(sec) {
  const safeSec = Math.max(0, Number(sec) || 0);
  const h = Math.floor(safeSec / 3600);
  const m = Math.floor((safeSec % 3600) / 60);
  const s = Math.floor(safeSec % 60);
  const ms = Math.round((safeSec % 1) * 1000);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')},${ms.toString().padStart(3, '0')}`;
}

function normalizeTimestamp(str) {
  if (!str) return '00:00:00,000';
  const clean = String(str).trim().replace('.', ',');
  const fullMatch = clean.match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})(?:,(\d{1,3}))?$/);
  if (fullMatch) {
    const h = fullMatch[1].padStart(2, '0');
    const m = fullMatch[2].padStart(2, '0');
    const s = fullMatch[3].padStart(2, '0');
    const ms = (fullMatch[4] || '0').padEnd(3, '0').slice(0, 3);
    return `${h}:${m}:${s},${ms}`;
  }
  const minMatch = clean.match(/^(\d{1,2}):(\d{1,2})(?:,(\d{1,3}))?$/);
  if (minMatch) {
    const m = minMatch[1].padStart(2, '0');
    const s = minMatch[2].padStart(2, '0');
    const ms = (minMatch[3] || '0').padEnd(3, '0').slice(0, 3);
    return `00:${m}:${s},${ms}`;
  }
  return formatSecondsToTimestamp(parseTimestampToSeconds(clean));
}

export default function SubtitleWorkspace({ initialProject, onSaveAndClose, onAddAnotherEpisode, user, lang = 'en' }) {
  const [project, setProject] = useState(initialProject);
  const [subtitles, setSubtitles] = useState(initialProject?.subtitles || []);
  const [characters, setCharacters] = useState(initialProject?.characters || []);
  const [visualSigns, setVisualSigns] = useState(initialProject?.visualSigns || []);
  const [isDetectingCharacters, setIsDetectingCharacters] = useState(false);
  const [isSavingCharacter, setIsSavingCharacter] = useState(false);
  const [isDetectingVisualSigns, setIsDetectingVisualSigns] = useState(false);
  const [isAddingSignToSubtitles, setIsAddingSignToSubtitles] = useState(false);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState('subtitles'); // 'subtitles', 'visual_signs', or 'characters'
  const [activeSubId, setActiveSubId] = useState(null);

  // Video Duration & Time update state for active subtitle preview overlay
  const [videoDurationSeconds, setVideoDurationSeconds] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [toastMsg, setToastMsg] = useState(null);

  // 3-Language Subtitle Radio Selection for Video Preview ('ja', 'en', 'ar')
  const [activeSrtLang, setActiveSrtLang] = useState('ar');

  // Modal / Action states
  const [isSaving, setIsSaving] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [exportFormat, setExportFormat] = useState('srt'); // 'srt' or 'ass'
  const [exportLang, setExportLang] = useState('ar'); // 'ar', 'en', 'ja'
  const [showReSubtitleModal, setShowReSubtitleModal] = useState(false);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [processingStatusText, setProcessingStatusText] = useState('');

  const videoRef = useRef(null);
  const videoContainerRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const importInputRef = useRef(null);
  const isAr = lang === 'ar';

  // Video Source with automatic MKV -> MP4 web compatibility fallback
  const [currentVideoSrc, setCurrentVideoSrc] = useState(
    initialProject?.videoUrl && /\.mkv$/i.test(initialProject.videoUrl)
      ? initialProject.videoUrl.replace(/\.mkv$/i, '.mp4')
      : (initialProject?.videoUrl || '')
  );

  useEffect(() => {
    if (project?.videoUrl) {
      const preferred = /\.mkv$/i.test(project.videoUrl)
        ? project.videoUrl.replace(/\.mkv$/i, '.mp4')
        : project.videoUrl;
      setCurrentVideoSrc(preferred);
    }
  }, [project?.videoUrl]);

  // Subtitle timing draft state: { [id]: { startTime, endTime, isDirty } }
  const [timingDrafts, setTimingDrafts] = useState({});

  const handleTimingDraftChange = (id, field, value) => {
    setTimingDrafts(prev => {
      const currentSub = subtitles.find(s => s.id === id);
      const prevDraft = prev[id] || {
        startTime: currentSub?.startTime || '00:00:00,000',
        endTime: currentSub?.endTime || '00:00:02,000',
        isDirty: false
      };
      return {
        ...prev,
        [id]: {
          ...prevDraft,
          [field]: value,
          isDirty: true
        }
      };
    });
  };

  const handleSaveTiming = async (id) => {
    const draft = timingDrafts[id];
    const sub = subtitles.find(s => s.id === id);
    if (!sub) return;

    const rawStart = String(draft?.startTime !== undefined ? draft.startTime : (sub.startTime ?? '')).trim();
    const rawEnd = String(draft?.endTime !== undefined ? draft.endTime : (sub.endTime ?? '')).trim();

    const showTimingError = (msg) => {
      setToastMsg(`⚠️ ${msg}`);
      setTimeout(() => setToastMsg(null), 4000);
      try { alert(msg); } catch (_) {}
    };

    if (!rawStart || !rawEnd) {
      showTimingError(isAr ? 'يرجى إدخال وقت البداية والنهاية معاً.' : 'Both start time and end time are required.');
      return;
    }

    if (rawStart.includes('-') || rawEnd.includes('-')) {
      showTimingError(isAr ? 'لا يمكن أن يكون التوقيت قيمة سالبة.' : 'Timestamps cannot be negative.');
      return;
    }

    const cleanStart = normalizeTimestamp(rawStart);
    const cleanEnd = normalizeTimestamp(rawEnd);

    const startSec = parseTimestampToSeconds(cleanStart);
    const endSec = parseTimestampToSeconds(cleanEnd);

    if (Number.isNaN(startSec) || Number.isNaN(endSec)) {
      showTimingError(isAr ? 'صيغة التوقيت غير صالحة.' : 'Invalid timestamp format.');
      return;
    }

    if (endSec <= startSec) {
      showTimingError(isAr ? 'يجب أن يكون وقت النهاية أكبر من وقت البداية.' : 'End time must be strictly greater than start time.');
      return;
    }

    if (videoDurationSeconds > 0 && endSec > videoDurationSeconds + 0.05) {
      showTimingError(
        isAr
          ? `لا يمكن أن يتجاوز وقت النهاية مدة الفيديو (${formatSecondsToTimestamp(videoDurationSeconds)}).`
          : `End time cannot exceed video duration (${formatSecondsToTimestamp(videoDurationSeconds)}).`
      );
      return;
    }

    const updatedSubtitles = subtitles.map(s => {
      if (s.id === id) {
        return {
          ...s,
          startTime: cleanStart,
          endTime: cleanEnd,
          startSeconds: startSec,
          endSeconds: endSec
        };
      }
      return s;
    });

    setSubtitles(updatedSubtitles);
    setTimingDrafts(prev => ({
      ...prev,
      [id]: {
        startTime: cleanStart,
        endTime: cleanEnd,
        isDirty: false
      }
    }));

    setToastMsg(isAr ? 'تم حفظ التوقيت بنجاح!' : 'Subtitle timing updated successfully!');
    setTimeout(() => setToastMsg(null), 2500);

    // Auto-save to server
    try {
      await fetch(`/api/project/${project.id}/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {})
        },
        body: JSON.stringify({ subtitles: updatedSubtitles, characters })
      });
    } catch (saveErr) {
      console.warn('Background timing auto-save error:', saveErr);
    }
  };

  // Floating Scroll to Top state & listener
  const [showScrollTop, setShowScrollTop] = useState(false);
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 250) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartAIProcessing = async () => {
    setIsProcessingAI(true);
    setProcessingProgress(10);
    setProcessingStatusText(isAr ? 'جاري بدء استخراج الصوت والترجمة...' : 'Starting audio extraction and transcription...');

    let isDone = false;
    const pollTimer = setInterval(async () => {
      if (isDone) return;
      try {
        const res = await fetch(`/api/project/${project.id}/progress?t=${Date.now()}`);
        const pData = await res.json();
        if (pData?.progress > 0) {
          setProcessingProgress(pData.progress);
          if (pData.status) setProcessingStatusText(pData.status);
        }
        if (pData?.progress === 100 || pData?.status === 'Completed' || pData?.status === 'ready') {
          isDone = true;
          clearInterval(pollTimer);
          try {
            const pRes = await fetch(`/api/project/${project.id}`, {
              headers: user?.id ? { 'x-user-id': user.id } : {}
            });
            const freshPrj = await pRes.json();
            if (freshPrj && freshPrj.id) {
              setProject(freshPrj);
              if (Array.isArray(freshPrj.subtitles)) setSubtitles(freshPrj.subtitles);
              if (Array.isArray(freshPrj.characters)) setCharacters(freshPrj.characters);
              if (Array.isArray(freshPrj.visualSigns)) setVisualSigns(freshPrj.visualSigns);
            }
          } catch (_) {}
          setIsProcessingAI(false);
          setProcessingProgress(0);
          setProcessingStatusText('');
          setToastMsg(isAr ? 'اكتمل تفريغ الصوت وتوليد الترجمة بنجاح!' : 'AI Transcription completed successfully!');
          setTimeout(() => setToastMsg(null), 4000);
        } else if (pData?.stage === 'process_failed' || pData?.error) {
          isDone = true;
          clearInterval(pollTimer);
          setIsProcessingAI(false);
          setProcessingProgress(0);
          setProcessingStatusText('');
          alert(pData.error || (isAr ? 'فشلت معالجة الصوت' : 'Audio processing failed'));
        }
      } catch (_) {}
    }, 2000);

    try {
      const res = await fetch('/api/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {})
        },
        body: JSON.stringify({
          projectId: project.id,
          projectName: project.projectName,
          projectType: project.projectType,
          mediaTitle: project.mediaTitle,
          videoDurationSecs: Math.round(videoDurationSeconds || 0)
        })
      });

      const data = await res.json();

      if (!res.ok || (!data.success && !data.project)) {
        isDone = true;
        clearInterval(pollTimer);
        throw new Error(data.error || 'Failed to process audio');
      }

      if (data.project && data.project.processingProgress === 100) {
        isDone = true;
        clearInterval(pollTimer);
        setProject(data.project);
        if (Array.isArray(data.project.subtitles)) setSubtitles(data.project.subtitles);
        if (Array.isArray(data.project.characters)) setCharacters(data.project.characters);
        if (Array.isArray(data.project.visualSigns)) setVisualSigns(data.project.visualSigns);
        setIsProcessingAI(false);
        setProcessingProgress(0);
        setProcessingStatusText('');
        setToastMsg(isAr ? 'اكتمل تفريغ الصوت وتوليد الترجمة بنجاح!' : 'AI Transcription completed successfully!');
        setTimeout(() => setToastMsg(null), 4000);
      }
    } catch (err) {
      if (!isDone) {
        console.warn('Process initial call note:', err.message);
      }
    }
  };

  // Seek video player to exact timestamp when clicking a line
  const handleSelectLine = (sub) => {
    setActiveSubId(sub.id);
    if (videoRef.current) {
      videoRef.current.currentTime = sub.startSeconds || 0;
      videoRef.current.play();
    }
  };

  // Video Player Time Update handler
  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      if (videoContainerRef.current?.requestFullscreen) {
        videoContainerRef.current.requestFullscreen().catch(err => {
          console.error(`Error attempting to enable full-screen mode: ${err.message}`);
        });
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Toggle Human Check Approved Status
  const handleApproveAll = () => {
    if (!subtitles || subtitles.length === 0) {
      setToastMsg(isAr ? 'لا توجد أسطر ترجمة لاعتمادها.' : 'No subtitle lines to approve.');
      setTimeout(() => setToastMsg(null), 2500);
      return;
    }
    setSubtitles(prev => prev.map(sub => ({ ...sub, approved: true })));
    setToastMsg(isAr ? 'تم اعتماد جميع الأسطر.' : 'All subtitle lines approved.');
    setTimeout(() => setToastMsg(null), 2000);
  };

  const handleToggleApproved = (id) => {
    setSubtitles(prev =>
      prev.map(sub => sub.id === id ? { ...sub, approved: !sub.approved } : sub)
    );
  };

  // Manual Add-Line handler
  const handleAddLine = () => {
    const last = subtitles.length > 0 ? subtitles[subtitles.length - 1] : null;
    let startSec = last ? Number(last.endSeconds ?? parseTimestampToSeconds(last.endTime)) : 0;
    if (videoDurationSeconds > 0 && startSec >= videoDurationSeconds) {
      startSec = Math.max(0, videoDurationSeconds - 2);
    }
    let endSec = startSec + 2;
    if (videoDurationSeconds > 0) {
      endSec = Math.min(endSec, videoDurationSeconds);
    }
    if (endSec <= startSec) {
      startSec = 0;
      endSec = videoDurationSeconds > 0 ? Math.min(2, videoDurationSeconds) : 2;
    }

    const startTime = formatSecondsToTimestamp(startSec);
    const endTime = formatSecondsToTimestamp(endSec);
    const newId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newSub = {
      id: newId,
      startTime,
      endTime,
      startSeconds: startSec,
      endSeconds: endSec,
      japaneseText: '',
      englishText: '',
      arabicText: '',
      approved: false,
      notes: ''
    };

    setSubtitles(prev => [...prev, newSub]);
    setTimingDrafts(prev => ({
      ...prev,
      [newId]: { startTime, endTime, isDirty: false }
    }));
    setToastMsg(isAr ? 'تمت إضافة سطر ترجمة جديد.' : 'New subtitle line added.');
    setTimeout(() => setToastMsg(null), 2500);
  };

  // Import .SRT / .VTT file handler
  const handleImportSubtitleFile = async (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['srt', 'vtt'].includes(ext)) {
      setToastMsg(isAr ? 'يرجى اختيار ملف بصيغة .srt أو .vtt فقط.' : 'Please select a valid .srt or .vtt file.');
      setTimeout(() => setToastMsg(null), 3500);
      return;
    }

    try {
      const raw = (await file.text()).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
      const blocks = raw.split(/\n{2,}/);
      const parsed = [];

      const sanitizeImported = (txt) =>
        String(txt || '')
          .replace(/<script[\s\S]*?<\/script>/gi, '')
          .replace(/<style[\s\S]*?<\/style>/gi, '')
          .replace(/<[^>]*>/g, '')
          .trim();

      for (const block of blocks) {
        const lines = block.split('\n').map(l => l.trimEnd()).filter(Boolean);
        if (lines.length === 0) continue;
        if (lines[0].toUpperCase().startsWith('WEBVTT') || lines[0].startsWith('NOTE')) continue;

        const timeLineIdx = lines.findIndex(l => l.includes('-->'));
        if (timeLineIdx === -1) continue;

        const timeMatch = lines[timeLineIdx].match(/(\d{1,2}:?\d{2}:\d{2}[.,]\d{1,3})\s*-->\s*(\d{1,2}:?\d{2}:\d{2}[.,]\d{1,3})/);
        if (!timeMatch) continue;

        const startTime = normalizeTimestamp(timeMatch[1]);
        const endTime = normalizeTimestamp(timeMatch[2]);
        const startSec = parseTimestampToSeconds(startTime);
        let endSec = parseTimestampToSeconds(endTime);
        if (endSec <= startSec) continue;
        if (videoDurationSeconds > 0 && endSec > videoDurationSeconds) {
          endSec = videoDurationSeconds;
        }

        const text = sanitizeImported(lines.slice(timeLineIdx + 1).join(' '));
        if (!text) continue;

        const id = `sub_${Date.now()}_${parsed.length}_${Math.random().toString(36).slice(2, 5)}`;
        parsed.push({
          id,
          startTime,
          endTime: formatSecondsToTimestamp(endSec),
          startSeconds: startSec,
          endSeconds: endSec,
          japaneseText: activeSrtLang === 'ja' ? text : '',
          englishText: activeSrtLang === 'en' ? text : '',
          arabicText: activeSrtLang === 'ar' ? text : '',
          approved: false,
          notes: ''
        });
      }

      if (parsed.length === 0) {
        setToastMsg(isAr ? 'لم يتم العثور على أسطر صالحة في الملف.' : 'No valid subtitle cues found in file.');
        setTimeout(() => setToastMsg(null), 3500);
        return;
      }

      const replaceExisting = subtitles.length === 0 || window.confirm(
        isAr
          ? `تم العثور على ${parsed.length} سطر. هل تريد استبدال الأسطر الحالية؟ (إلغاء = إضافة إلى النهاية)`
          : `Found ${parsed.length} cue(s). Replace existing lines? (Cancel = append to end)`
      );

      const nextList = replaceExisting ? parsed : [...subtitles, ...parsed];
      setSubtitles(nextList);
      setTimingDrafts(prev => {
        const next = replaceExisting ? {} : { ...prev };
        for (const s of parsed) {
          next[s.id] = { startTime: s.startTime, endTime: s.endTime, isDirty: false };
        }
        return next;
      });
      setToastMsg(isAr ? `تم استيراد ${parsed.length} سطر بنجاح!` : `Imported ${parsed.length} subtitle line(s)!`);
      setTimeout(() => setToastMsg(null), 3000);
    } catch (err) {
      setToastMsg(isAr ? 'فشل قراءة ملف الترجمة.' : 'Failed to parse subtitle file.');
      setTimeout(() => setToastMsg(null), 3500);
    }
  };

  // Update Japanese Line
  const handleJapaneseChange = (id, newText) => {
    setSubtitles(prev =>
      prev.map(sub => sub.id === id ? { ...sub, japaneseText: newText } : sub)
    );
  };

  // Update English Translation
  const handleEnglishChange = (id, newText) => {
    setSubtitles(prev =>
      prev.map(sub => sub.id === id ? { ...sub, englishText: newText } : sub)
    );
  };

  // Update Arabic Translation
  const handleArabicChange = (id, newText) => {
    setSubtitles(prev =>
      prev.map(sub => sub.id === id ? { ...sub, arabicText: newText } : sub)
    );
  };

  // Save project file & 3 SRT files in project folder, close editor, and return
  const handleSave = async () => {
    if (!subtitles || subtitles.length === 0) {
      setToastMsg(isAr ? 'لا توجد أسطر ترجمة للحفظ.' : 'No subtitle lines to save.');
      setTimeout(() => setToastMsg(null), 2500);
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch(`/api/project/${project.id}/save`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {})
        },
        body: JSON.stringify({ subtitles, characters })
      });
      const data = await res.json();
      if (data.success) {
        setToastMsg(lang === 'ar' ? 'تم حفظ التعديلات بنجاح' : 'Changes saved successfully!');
        setTimeout(() => setToastMsg(null), 3000);
      } else {
        alert(data.error || 'Failed to save.');
      }
    } catch (err) {
      console.error('Save failed:', err);
      alert('Failed to save project state.');
    } finally {
      setIsSaving(false);
    }
  };

  // Character Matrix: Global Search & Replace across all subtitle lines
  const handleSaveCharacter = async (characterId, oldNames, newNames) => {
    setIsSavingCharacter(true);
    try {
      const res = await fetch(`/api/project/${project.id}/characters/replace`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {})
        },
        body: JSON.stringify({ characterId, oldNames, newNames })
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.subtitles)) setSubtitles(data.subtitles);
        if (Array.isArray(data.characters)) setCharacters(data.characters);
        setToastMsg(
          isAr
            ? `تم تحديث اسم الشخصية واستبدالها في ${data.updatedCount || 0} سطراً!`
            : `Updated character and replaced in ${data.updatedCount || 0} line(s)!`
        );
        setTimeout(() => setToastMsg(null), 3500);
        return true;
      } else {
        alert(data.error || 'Failed to update character');
        return false;
      }
    } catch (err) {
      console.error('Character replace error:', err);
      alert('Failed to replace character names');
      return false;
    } finally {
      setIsSavingCharacter(false);
    }
  };

  // Character Matrix: Re-detect / scan characters using Gemini
  const handleDetectCharacters = async () => {
    setIsDetectingCharacters(true);
    try {
      const res = await fetch(`/api/project/${project.id}/characters/detect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {})
        }
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.characters)) {
        setCharacters(data.characters);
        setToastMsg(
          isAr
            ? `تم استخراج ${data.characters.length} شخصية بنجاح!`
            : `Successfully detected ${data.characters.length} characters!`
        );
        setTimeout(() => setToastMsg(null), 3500);
      } else {
        alert(data.error || 'Failed to extract characters');
      }
    } catch (err) {
      console.error('Character detect error:', err);
      alert('Failed to extract characters');
    } finally {
      setIsDetectingCharacters(false);
    }
  };

  // Visual OCR: Re-scan / detect on-screen signs across video
  const handleDetectVisualSigns = async () => {
    setIsDetectingVisualSigns(true);
    try {
      const res = await fetch(`/api/project/${project.id}/visual-signs/detect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {})
        }
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.visualSigns)) {
        setVisualSigns(data.visualSigns);
        setToastMsg(
          isAr
            ? `تم استخراج ${data.visualSigns.length} لوحة ونص في الفيديو بنجاح!`
            : `Detected ${data.visualSigns.length} on-screen visual signs!`
        );
        setTimeout(() => setToastMsg(null), 3500);
      } else {
        alert(data.error || 'Failed to detect visual signs');
      }
    } catch (err) {
      console.error('Visual signs detect error:', err);
      alert('Failed to detect visual signs');
    } finally {
      setIsDetectingVisualSigns(false);
    }
  };

  // Visual OCR: Update a visual sign (Arabic text / ASS position)
  const handleUpdateVisualSign = async (signId, updates) => {
    const updatedList = visualSigns.map(s => s.id === signId ? { ...s, ...updates } : s);
    setVisualSigns(updatedList);
    try {
      await fetch(`/api/project/${project.id}/visual-signs`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {})
        },
        body: JSON.stringify({ visualSigns: updatedList })
      });
    } catch (err) {
      console.error('Failed to save visual sign updates:', err);
    }
  };

  // Visual OCR: Convert visual sign to subtitle line
  const handleAddSignToSubtitles = async (sign) => {
    setIsAddingSignToSubtitles(true);
    try {
      const res = await fetch(`/api/project/${project.id}/visual-signs/add-to-subtitles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {})
        },
        body: JSON.stringify({ sign })
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.subtitles)) setSubtitles(data.subtitles);
        if (Array.isArray(data.visualSigns)) setVisualSigns(data.visualSigns);
        setToastMsg(
          isAr
            ? 'تم إدراج اللوحة في أسطر الترجمة بنجاح!'
            : 'Visual sign successfully added to subtitle script!'
        );
        setTimeout(() => setToastMsg(null), 3500);
      } else {
        alert(data.error || 'Failed to add sign to subtitles');
      }
    } catch (err) {
      console.error('Add sign to subtitles error:', err);
      alert('Failed to add sign to subtitles');
    } finally {
      setIsAddingSignToSubtitles(false);
    }
  };

  // Delete project recursively on server
  const handleDeleteProject = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/project/${project.id}`, {
        method: 'DELETE',
        headers: user?.id ? { 'x-user-id': user.id } : {}
      });
      const data = await res.json();
      if (data.success) {
        setShowDeleteModal(false);
        onSaveAndClose();
      } else {
        alert(data.error || 'Failed to delete project.');
      }
    } catch (err) {
      console.error('Delete failed:', err);
      alert('Failed to delete project.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Helper to format timestamps for ASS/SSA (H:MM:SS.CC)
  const formatAssTime = (ts) => {
    if (typeof ts === 'number' && !isNaN(ts)) {
      const totalMs = Math.round(ts * 1000);
      const hrs = Math.floor(totalMs / 3600000);
      const mins = Math.floor((totalMs % 3600000) / 60000);
      const secs = Math.floor((totalMs % 60000) / 1000);
      const cs = Math.floor((totalMs % 1000) / 10);
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
    }
    let str = String(ts || '00:00:00,000').trim().replace(',', '.');
    const parts = str.split(':');
    if (parts.length === 3) {
      const hrs = parseInt(parts[0], 10) || 0;
      const mins = String(parseInt(parts[1], 10) || 0).padStart(2, '0');
      const secParts = parts[2].split('.');
      const secs = String(parseInt(secParts[0], 10) || 0).padStart(2, '0');
      const ms = String(secParts[1] || '00').padEnd(2, '0').substring(0, 2);
      return `${hrs}:${mins}:${secs}.${ms}`;
    }
    return '0:00:00.00';
  };

  // Generate & Download Subtitle File (.srt, .vtt, .ass, or .ssa) with sanitization
  const handleTriggerExport = async (e) => {
    if (e) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
    }

    const safeSubs = Array.isArray(subtitles) ? subtitles : [];
    if (safeSubs.length === 0) {
      alert(isAr ? 'لا توجد أسطر ترجمة لتصديرها.' : 'No subtitle lines available to export.');
      return;
    }

    // 1. Auto-save current subtitle edits to server
    try {
      const saveHeaders = { 'Content-Type': 'application/json' };
      if (user?.id) saveHeaders['x-user-id'] = user.id;
      await fetch(`/api/project/${project.id}/save`, {
        method: 'POST',
        headers: saveHeaders,
        body: JSON.stringify({ subtitles })
      });
    } catch (err) {
      console.error('Pre-export save error:', err);
    }

    const sanitizePlainSubtitleText = (raw) =>
      String(raw || '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/\{[^}]*\}/g, '')
        .replace(/<[^>]*>/g, '')
        .replace(/\r?\n/g, ' ')
        .trim();

    const sanitizeAssText = (raw) =>
      String(raw || '')
        .replace(/\{[^}]*\}/g, (match) => `(${match.slice(1, -1)})`)
        .replace(/<[^>]*>/g, '')
        .replace(/\r?\n/g, '\\N')
        .trim();

    // 2. Generate local UTF-8 BOM content
    const BOM = '\uFEFF';
    let content = BOM;

    if (exportFormat === 'ass' || exportFormat === 'ssa') {
      const isSsa = exportFormat === 'ssa';
      const projTitle = sanitizePlainSubtitleText(project?.projectName || 'Subtie Fansub');

      content += `[Script Info]\n`;
      content += `; Script generated by Subtie Fansub AI\n`;
      content += `Title: ${projTitle}\n`;
      content += `Original Script: Subtie AI\n`;
      content += `ScriptType: ${isSsa ? 'v4.00' : 'v4.00+'}\n`;
      content += `WrapStyle: 0\n`;
      if (!isSsa) {
        content += `ScaledBorderAndShadow: yes\n`;
        content += `YCbCr Matrix: TV.709\n`;
      }
      content += `PlayResX: 1920\n`;
      content += `PlayResY: 1080\n\n`;

      if (isSsa) {
        content += `[V4 Styles]\n`;
        content += `Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, TertiaryColour, BackColour, Bold, Italic, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, AlphaLevel, Encoding\n`;
        content += `Style: Default,Arial,48,16777215,65535,0,0,-1,0,1,2,1,2,30,30,30,0,1\n`;
        content += `Style: Title,Arial,56,58879,65535,0,0,-1,0,1,3,2,6,30,30,40,0,1\n`;
        content += `Style: Sign,Arial,46,16777215,65535,0,0,-1,0,1,2,1,6,30,30,40,0,1\n`;
        content += `Style: TopSign,Arial,46,16777215,65535,0,0,-1,0,1,2,1,6,30,30,40,0,1\n`;
        content += `Style: CenterSign,Arial,48,16777215,65535,0,0,-1,0,1,2,1,5,30,30,30,0,1\n\n`;
      } else {
        content += `[V4+ Styles]\n`;
        content += `Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n`;
        content += `Style: Default,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,2.5,1.5,2,30,30,30,1\n`;
        content += `Style: Title,Arial,56,&H0000E5FF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3.0,2.0,8,30,30,40,1\n`;
        content += `Style: Sign,Arial,46,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,2.5,1.5,8,30,30,40,1\n`;
        content += `Style: TopSign,Arial,46,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,2.5,1.5,8,30,30,40,1\n`;
        content += `Style: CenterSign,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,2.5,1.5,5,30,30,30,1\n\n`;
      }

      content += `[Events]\n`;
      content += isSsa
        ? `Format: Marked, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`
        : `Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;

      safeSubs.forEach((sub) => {
        const rawText = exportLang === 'en'
          ? (sub?.englishText || '')
          : exportLang === 'ja'
          ? (sub?.japaneseText || '')
          : (sub?.arabicText || sub?.englishText || sub?.japaneseText || '');
        const text = sanitizeAssText(rawText);
        if (!text) return;

        const start = formatAssTime(sub?.startTime || sub?.startSeconds || '00:00:00,000');
        const end = formatAssTime(sub?.endTime || sub?.endSeconds || '00:00:05,000');

        const isTitle = sub?.category === 'title' || (sub?.metadata && sub.metadata.isTitle);
        const isSign = sub?.track === 'sign' ||
          ['title', 'character_card', 'sign', 'letter', 'screen', 'location'].includes(sub?.category) ||
          (sub?.assPosition && sub.assPosition !== '\\an2' && sub.assPosition !== '2');

        let styleName = 'Default';
        if (isTitle) {
          styleName = 'Title';
        } else if (sub?.assPosition === '\\an5' || sub?.category === 'screen') {
          styleName = 'CenterSign';
        } else if (isSign) {
          styleName = 'Sign';
        }

        let posTag = '';
        if (sub?.assPosition) {
          let p = String(sub.assPosition).trim();
          if (/^\\?an[1-9]$/i.test(p)) {
            if (!p.startsWith('\\')) p = '\\' + p;
            posTag = `{${p}}`;
          }
        } else if (isTitle) {
          posTag = '{\\an8}';
        } else if (sub?.category === 'screen') {
          posTag = '{\\an5}';
        } else if (isSign) {
          posTag = '{\\an8}';
        }

        let finalText = text;
        if (posTag && posTag !== '{\\an2}') {
          finalText = `${posTag}${text}`;
        }

        const eventPrefix = isSsa ? 'Dialogue: Marked=0' : 'Dialogue: 0';
        content += `${eventPrefix},${start},${end},${styleName},,0,0,0,,${finalText}\n`;
      });
    } else if (exportFormat === 'vtt') {
      content += `WEBVTT\n\n`;
      safeSubs.forEach((sub, idx) => {
        const raw = exportLang === 'en' ? (sub?.englishText || '') : exportLang === 'ja' ? (sub?.japaneseText || '') : (sub?.arabicText || '');
        const text = sanitizePlainSubtitleText(raw);
        let start = String(sub?.startTime || '00:00:00.000').trim().replace(',', '.');
        let end = String(sub?.endTime || '00:00:05.000').trim().replace(',', '.');
        if (start.length === 8) start += '.000';
        if (end.length === 8) end += '.000';
        content += `${idx + 1}\n${start} --> ${end}\n${text}\n\n`;
      });
    } else {
      // Default: SRT format
      safeSubs.forEach((sub, idx) => {
        const raw = exportLang === 'en' ? (sub?.englishText || '') : exportLang === 'ja' ? (sub?.japaneseText || '') : (sub?.arabicText || '');
        const text = sanitizePlainSubtitleText(raw);
        let start = String(sub?.startTime || '00:00:00,000').trim().replace('.', ',');
        let end = String(sub?.endTime || '00:00:05,000').trim().replace('.', ',');
        if (start.length === 8) start += ',000';
        if (end.length === 8) end += ',000';
        content += `${idx + 1}\n${start} --> ${end}\n${text}\n\n`;
      });
    }

    let safeProj = String(project?.projectName || 'Project').replace(/[/\\?%*:|"<>]/g, '-').trim();
    let safeEp = String(project?.mediaTitle || 'Episode').replace(/[/\\?%*:|"<>]/g, '-').trim();
    safeEp = safeEp.replace(/\.(mp4|mkv|avi|mov|webm)$/i, '');
    const fileName = `[${safeProj}]-[${safeEp}].${exportFormat}`;

    // 3. Engine A: Direct Anchor Download with Blob
    try {
      const blob = new Blob([content], { type: 'application/octet-stream;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
        if (document.body.contains(a)) document.body.removeChild(a);
      }, 500);
    } catch (err) {
      console.error('Blob download engine failed, triggering iframe backup:', err);
      // Engine B: Hidden iFrame Backup
      const exportUrl = `/api/project/${project.id}/export?format=${exportFormat}&lang=${exportLang}`;
      let iframe = document.getElementById('hidden-download-iframe');
      if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'hidden-download-iframe';
        iframe.style.display = 'none';
        document.body.appendChild(iframe);
      }
      iframe.src = exportUrl;
    }

    setShowExportModal(false);
  };

  const totalLines = subtitles.length;
  const approvedCount = subtitles.filter(s => s.approved).length;

  const formatDuration = (secs) => {
    if (!secs || isNaN(secs)) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Filter ALL active subtitle cues at current video timestamp (supports simultaneous dialogue & signs)
  const activeCues = subtitles.filter(s => {
    const start = s.startSeconds ?? 0;
    const end = s.endSeconds ?? (start + 3);
    return currentTime >= start && currentTime <= end;
  });

  const isSignCue = (cue) => {
    if (cue.track === 'sign') return true;
    if (cue.category && ['title', 'character_card', 'sign', 'letter', 'screen', 'location'].includes(cue.category)) return true;
    if (cue.assPosition && cue.assPosition !== '\\an2') return true;
    return false;
  };

  const getCueText = (cue) => {
    if (!cue) return '';
    return activeSrtLang === 'ja'
      ? (cue.japaneseText || '')
      : activeSrtLang === 'en'
      ? (cue.englishText || '')
      : (cue.arabicText || cue.englishText || cue.japaneseText || '');
  };

  const activeSigns = activeCues.filter(isSignCue);
  const activeDialogues = activeCues.filter(c => !isSignCue(c));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Global Toast Notification */}
      {toastMsg && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 bg-emerald-500/90 text-white px-6 py-3 rounded-2xl shadow-xl font-black flex items-center space-x-2 rtl:space-x-reverse border border-emerald-400">
          <CheckCircle2 className="w-5 h-5" />
          <span>{toastMsg}</span>
        </div>
      )}
      
      {/* Top Header: Video Info & High-Contrast Action Buttons */}
      <div className="flex flex-col xl:flex-row items-center justify-between gap-4 glass-panel p-4 sm:p-5 rounded-3xl border border-purple-500/20 shadow-xl sticky top-4 z-30 backdrop-blur-3xl" dir={isAr ? 'rtl' : 'ltr'}>
        
        {/* Left Section: Back & Add Episode */}
        <div className="flex w-full xl:w-auto items-center justify-between xl:justify-start gap-3">
          <button
            onClick={onSaveAndClose}
            className="flex items-center justify-center space-x-1.5 rtl:space-x-reverse px-4 py-2.5 rounded-xl bg-slate-900 theme-light:bg-purple-700 border border-slate-700 theme-light:border-purple-800 text-white font-black text-xs sm:text-sm shadow-md transition hover:scale-105"
            title={isAr ? 'الخروج' : 'Exit'}
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{isAr ? 'رجوع' : 'Back'}</span>
          </button>
          
          {onAddAnotherEpisode && (
            <button
              onClick={onAddAnotherEpisode}
              className="flex items-center justify-center space-x-1.5 rtl:space-x-reverse px-4 py-2.5 rounded-xl bg-sky-900/50 theme-light:bg-sky-600 border border-sky-700/50 theme-light:border-sky-500 text-sky-200 theme-light:text-white font-black text-xs sm:text-sm shadow-sm transition hover:scale-105"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">{isAr ? 'إضافة حلقة' : 'Add Episode'}</span>
            </button>
          )}
        </div>

        {/* Center Section: Title & Media Type */}
        <div className={`flex-1 min-w-0 flex flex-col items-center text-center px-2`}>
          <div className="inline-flex items-center space-x-2 rtl:space-x-reverse bg-purple-950 theme-light:bg-purple-700 px-3.5 py-1.5 rounded-full border border-purple-500/30 theme-light:border-purple-800 text-purple-200 theme-light:text-white text-xs font-black shadow-sm mb-1">
            <Layers className="w-3 h-3 text-pink-400 theme-light:text-yellow-300" />
            <span className="truncate max-w-[200px] sm:max-w-[400px]">{project.projectType} • {project.projectName}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white theme-light:text-slate-950 truncate max-w-full px-4">
            {project.mediaTitle}
          </h2>
        </div>

        {/* Right Section: Action Buttons */}
        <div className="flex flex-wrap items-center justify-center xl:justify-end gap-2 sm:gap-3 w-full xl:w-auto">
          
          {/* Delete Project */}
          <button
            onClick={() => setShowDeleteModal(true)}
            className="flex items-center justify-center p-2.5 sm:px-4 sm:py-2.5 rounded-xl bg-rose-950/60 theme-light:bg-rose-600 border border-rose-500/30 text-rose-200 theme-light:text-white font-black text-xs sm:text-sm shadow-md transition hover:bg-rose-900/80 hover:scale-105"
            title={isAr ? 'حذف المشروع' : 'Delete Project'}
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden xl:inline ltr:ml-1.5 rtl:mr-1.5">{isAr ? 'حذف' : 'Delete'}</span>
          </button>

          {/* ReSubtitle */}
          <button
            onClick={() => setShowReSubtitleModal(true)}
            className="flex items-center justify-center p-2.5 sm:px-4 sm:py-2.5 rounded-xl bg-amber-900/60 theme-light:bg-amber-500 border border-amber-500/30 text-amber-300 theme-light:text-white font-black text-xs sm:text-sm shadow-md transition hover:bg-amber-800/80 hover:scale-105"
            title={isAr ? 'إعادة الترجمة' : 'ReSubtitle'}
          >
            <RefreshCcw className="w-4 h-4" />
            <span className="hidden lg:inline ltr:ml-1.5 rtl:mr-1.5">{isAr ? 'إعادة الترجمة' : 'ReSubtitle'}</span>
          </button>
          
          {/* Add Line */}
          <button
            type="button"
            onClick={handleAddLine}
            className="flex items-center justify-center p-2.5 sm:px-3.5 sm:py-2.5 rounded-xl bg-indigo-900/60 theme-light:bg-indigo-600 border border-indigo-500/30 text-indigo-200 theme-light:text-white font-black text-xs sm:text-sm shadow-md transition hover:bg-indigo-800/80 hover:scale-105"
            title={isAr ? 'إضافة سطر ترجمة جديد' : 'Add Subtitle Line'}
          >
            <Plus className="w-4 h-4" />
            <span className="hidden xl:inline ltr:ml-1.5 rtl:mr-1.5">{isAr ? 'إضافة سطر' : 'Add Line'}</span>
          </button>

          {/* Import SRT/VTT */}
          <input
            ref={importInputRef}
            type="file"
            accept=".srt,.vtt"
            onChange={handleImportSubtitleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="flex items-center justify-center p-2.5 sm:px-3.5 sm:py-2.5 rounded-xl bg-teal-900/60 theme-light:bg-teal-600 border border-teal-500/30 text-teal-200 theme-light:text-white font-black text-xs sm:text-sm shadow-md transition hover:bg-teal-800/80 hover:scale-105"
            title={isAr ? 'استيراد ملف SRT أو VTT' : 'Import SRT/VTT'}
          >
            <Upload className="w-4 h-4" />
            <span className="hidden xl:inline ltr:ml-1.5 rtl:mr-1.5">{isAr ? 'استيراد' : 'Import'}</span>
          </button>

          {/* Export */}
          <button
            type="button"
            onClick={() => {
              if (!subtitles || subtitles.length === 0) {
                setToastMsg(isAr ? 'لا توجد أسطر ترجمة لتصديرها بعد.' : 'No subtitle lines yet to export.');
                setTimeout(() => setToastMsg(null), 3000);
                return;
              }
              setShowExportModal(true);
            }}
            className="flex items-center justify-center p-2.5 sm:px-4 sm:py-2.5 rounded-xl bg-slate-800 theme-light:bg-slate-700 border border-slate-600 theme-light:border-slate-500 text-white font-black text-xs sm:text-sm shadow-md transition hover:bg-slate-700 hover:scale-105"
            title={isAr ? 'تصدير الملفات' : 'Export'}
          >
            <Download className="w-4 h-4 text-purple-300 theme-light:text-purple-200" />
            <span className="hidden lg:inline ltr:ml-1.5 rtl:mr-1.5">{isAr ? 'تصدير' : 'Export'}</span>
          </button>

          {/* Approve All */}
          <button
            onClick={handleApproveAll}
            className="flex items-center justify-center p-2.5 sm:px-4 sm:py-2.5 rounded-xl bg-emerald-900/60 theme-light:bg-emerald-600 border border-emerald-500/30 text-emerald-200 theme-light:text-white font-black text-xs sm:text-sm shadow-md transition hover:bg-emerald-800/80 hover:scale-105"
            title={isAr ? 'اعتماد الكل' : 'Approve All'}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span className="hidden xl:inline ltr:ml-1.5 rtl:mr-1.5">{isAr ? 'اعتماد الكل' : 'Approve All'}</span>
          </button>

          {/* Save & Exit */}
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center justify-center px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 hover:opacity-90 text-white font-black text-xs sm:text-sm shadow-lg shadow-purple-500/20 transition disabled:opacity-50 border border-purple-400/30"
          >
            <Save className="w-4 h-4 text-pink-200" />
            <span className="ltr:ml-1.5 rtl:mr-1.5">{isSaving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ' : 'Save')}</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Side: Loaded Video Player, 3 SRT Radio Selector Bar & Stats */}
        <div className="lg:col-span-5 glass-panel-glow rounded-3xl p-4 border border-purple-500/30 shadow-2xl sticky top-24 space-y-4">
          <div className="flex items-center justify-between px-2" dir={isAr ? 'rtl' : 'ltr'}>
            <span className="text-xs font-black text-white theme-light:text-slate-950 flex items-center space-x-1.5 rtl:space-x-reverse">
              <Film className="w-4 h-4 text-purple-400 theme-light:text-purple-700" />
              <span>{isAr ? 'مشغل الفيديو' : 'Loaded Media Player'}</span>
            </span>
            <span className="text-[11px] editor-approved-badge px-3 py-0.5 rounded-full font-black shadow-sm">
              {approvedCount}/{totalLines} {isAr ? 'معتمد' : 'Approved'}
            </span>
          </div>

          {/* HTML5 Video Player with Live Subtitle Overlay */}
          <div 
            ref={videoContainerRef}
            className={`relative w-full rounded-2xl overflow-hidden bg-black shadow-inner border border-slate-800 flex items-center justify-center ${isFullscreen ? 'h-screen' : 'aspect-video'}`}
          >
            <video
              ref={videoRef}
              src={currentVideoSrc}
              controls
              controlsList="nofullscreen"
              playsInline
              webkit-playsinline="true"
              preload="metadata"
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={() => setVideoDurationSeconds(videoRef.current?.duration || 0)}
              onError={() => {
                if (currentVideoSrc && /\.mkv$/i.test(currentVideoSrc)) {
                  setCurrentVideoSrc(currentVideoSrc.replace(/\.mkv$/i, '.mp4'));
                } else if (currentVideoSrc && /\.mp4$/i.test(currentVideoSrc) && project?.videoUrl && /\.mkv$/i.test(project.videoUrl)) {
                  setCurrentVideoSrc(project.videoUrl);
                }
              }}
              className="w-full h-full object-contain"
            />
            
            {/* Custom Fullscreen Button */}
            <button
              onClick={toggleFullScreen}
              className="absolute top-4 right-4 z-30 bg-black/60 text-white p-2.5 rounded-xl hover:bg-black/90 hover:scale-105 transition border border-white/20 shadow-lg backdrop-blur-md"
              title={isFullscreen ? (isAr ? 'إنهاء ملء الشاشة' : 'Exit Fullscreen') : (isAr ? 'ملء الشاشة' : 'Fullscreen')}
            >
              {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
            </button>

            {/* DYNAMIC MULTI-TRACK SUBTITLE OVERLAYS: SIMULTANEOUS SIGNS & DIALOGUE */}

            {/* 1. In-Universe Visual Signs (Top, Center, or Screen Cards) */}
            {activeSigns.length > 0 && (
              <div className="absolute inset-0 pointer-events-none z-20 p-4 flex flex-col justify-between">
                {/* Top Signs (\an8, \an7, \an9 or default signs) */}
                <div className="flex flex-col items-center gap-2">
                  {activeSigns
                    .filter(s => !s.assPosition || s.assPosition === '\\an8' || s.assPosition === '\\an7' || s.assPosition === '\\an9')
                    .map(s => {
                      const text = getCueText(s);
                      if (!text) return null;
                      const alignClass = s.assPosition === '\\an7' ? 'self-start text-left rtl:text-right' : s.assPosition === '\\an9' ? 'self-end text-right rtl:text-left' : 'self-center text-center';
                      return (
                        <div key={s.id} className={`${alignClass} max-w-[85%] bg-purple-950/90 text-white px-3.5 py-1.5 rounded-xl border border-pink-500/60 shadow-2xl backdrop-blur-md`}>
                          <span className="text-[10px] text-pink-300 font-bold block uppercase tracking-wider">
                            {s.category ? (isAr ? `[ لوحة: ${s.category} ]` : `[ Sign: ${s.category} ]`) : (isAr ? '[ لوحة توضيحية ]' : '[ Visual Sign ]')}
                          </span>
                          <p className={`${isFullscreen ? 'text-xl sm:text-2xl' : 'text-xs sm:text-sm'} font-black text-white`} dir={activeSrtLang === 'ar' ? 'rtl' : 'ltr'}>
                            {text}
                          </p>
                        </div>
                      );
                    })}
                </div>

                {/* Center Signs (\an5) */}
                <div className="flex flex-col items-center gap-2 my-auto">
                  {activeSigns
                    .filter(s => s.assPosition === '\\an5')
                    .map(s => {
                      const text = getCueText(s);
                      if (!text) return null;
                      return (
                        <div key={s.id} className="max-w-[80%] bg-purple-950/95 text-white px-4 py-2 rounded-2xl border-2 border-pink-500/70 shadow-2xl backdrop-blur-lg text-center">
                          <span className="text-[10px] text-pink-300 font-bold block uppercase tracking-wider mb-0.5">
                            {isAr ? '[ نص معروض بالمركز ]' : '[ Center Display ]'}
                          </span>
                          <p className={`${isFullscreen ? 'text-2xl sm:text-3xl' : 'text-sm sm:text-base'} font-black text-white`} dir={activeSrtLang === 'ar' ? 'rtl' : 'ltr'}>
                            {text}
                          </p>
                        </div>
                      );
                    })}
                </div>

                {/* Bottom Signs (\an2 signs positioned slightly above bottom dialogue) */}
                <div className="flex flex-col items-center gap-2 mb-16">
                  {activeSigns
                    .filter(s => s.assPosition === '\\an2')
                    .map(s => {
                      const text = getCueText(s);
                      if (!text) return null;
                      return (
                        <div key={s.id} className="max-w-[85%] bg-purple-950/90 text-white px-3 py-1 rounded-xl border border-pink-400/50 shadow-xl backdrop-blur-md text-center">
                          <p className={`${isFullscreen ? 'text-lg sm:text-xl' : 'text-xs sm:text-sm'} font-bold text-pink-200`} dir={activeSrtLang === 'ar' ? 'rtl' : 'ltr'}>
                            {text}
                          </p>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* 2. Spoken Dialogue Subtitles (Bottom Screen Overlay) */}
            {activeDialogues.length > 0 && (
              <div className={`absolute left-3 right-3 z-20 flex flex-col items-center justify-center text-center pointer-events-none ${isFullscreen ? 'bottom-20' : 'bottom-8'} gap-1.5`}>
                {activeDialogues.map(d => {
                  const text = getCueText(d);
                  if (!text) return null;
                  return (
                    <p
                      key={d.id}
                      className={`${isFullscreen ? 'text-2xl sm:text-4xl' : 'text-sm sm:text-base'} font-black leading-snug anime-subtitle-overlay tracking-wide bg-black/70 px-4 py-1.5 rounded-xl border border-white/20 drop-shadow-2xl text-white`}
                      dir={activeSrtLang === 'ar' ? 'rtl' : 'ltr'}
                    >
                      {text}
                    </p>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3 SRT VERSIONS RADIO SELECTION BAR */}
          <div className="p-3 rounded-2xl bg-purple-950/60 theme-light:bg-purple-100 border border-purple-500/30 theme-light:border-purple-300 shadow-sm space-y-2" dir={isAr ? 'rtl' : 'ltr'}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-purple-200 theme-light:text-purple-950 flex items-center space-x-1.5 rtl:space-x-reverse">
                <Languages className="w-4 h-4 text-pink-400 theme-light:text-purple-700" />
                <span>{isAr ? 'ترجمة الفك والتزامن (ملف SRT):' : 'Preview Subtitle Language:'}</span>
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className={`flex items-center justify-center space-x-1.5 rtl:space-x-reverse p-2.5 rounded-xl border-2 cursor-pointer transition ${
                activeSrtLang === 'ja'
                  ? 'bg-gradient-to-r from-purple-700 via-pink-600 to-indigo-700 text-white border-purple-400 font-black shadow-md wizard-white-text'
                  : 'bg-purple-950 theme-light:bg-purple-800 text-white border-purple-500/40 theme-light:border-purple-600 font-black wizard-white-text hover:bg-purple-800'
              }`}>
                <input
                  type="radio"
                  name="srtLang"
                  value="ja"
                  checked={activeSrtLang === 'ja'}
                  onChange={() => setActiveSrtLang('ja')}
                  className="accent-pink-500 cursor-pointer hidden"
                />
                <span className="text-xs text-white font-black">{isAr ? 'اليابانية' : 'Japanese'}</span>
              </label>

              <label className={`flex items-center justify-center space-x-1.5 rtl:space-x-reverse p-2.5 rounded-xl border-2 cursor-pointer transition ${
                activeSrtLang === 'en'
                  ? 'bg-gradient-to-r from-purple-700 via-pink-600 to-indigo-700 text-white border-purple-400 font-black shadow-md wizard-white-text'
                  : 'bg-purple-950 theme-light:bg-purple-800 text-white border-purple-500/40 theme-light:border-purple-600 font-black wizard-white-text hover:bg-purple-800'
              }`}>
                <input
                  type="radio"
                  name="srtLang"
                  value="en"
                  checked={activeSrtLang === 'en'}
                  onChange={() => setActiveSrtLang('en')}
                  className="accent-pink-500 cursor-pointer hidden"
                />
                <span className="text-xs text-white font-black">{isAr ? 'الإنجليزية' : 'English'}</span>
              </label>

              <label className={`flex items-center justify-center space-x-1.5 rtl:space-x-reverse p-2.5 rounded-xl border-2 cursor-pointer transition ${
                activeSrtLang === 'ar'
                  ? 'bg-gradient-to-r from-purple-700 via-pink-600 to-indigo-700 text-white border-purple-400 font-black shadow-md wizard-white-text'
                  : 'bg-purple-950 theme-light:bg-purple-800 text-white border-purple-500/40 theme-light:border-purple-600 font-black wizard-white-text hover:bg-purple-800'
              }`}>
                <input
                  type="radio"
                  name="srtLang"
                  value="ar"
                  checked={activeSrtLang === 'ar'}
                  onChange={() => setActiveSrtLang('ar')}
                  className="accent-pink-500 cursor-pointer hidden"
                />
                <span className="text-xs text-white font-black">{isAr ? 'العربية' : 'Arabic'}</span>
              </label>
            </div>
          </div>

          {/* Under Video Statistics Box: Video Duration & Line Count */}
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl editor-stats-box text-center shadow-sm" dir={isAr ? 'rtl' : 'ltr'}>
            <div className="flex items-center justify-center space-x-2.5 rtl:space-x-reverse">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 editor-stats-icon-bg-clock shadow-sm">
                <Clock className="w-4 h-4" />
              </div>
              <div className="text-right rtl:text-right ltr:text-left">
                <span className="text-[10px] editor-stats-label font-bold block">{isAr ? 'مدة الفيديو' : 'Video Duration'}</span>
                <span className="text-xs font-black editor-stats-val block">{formatDuration(videoDurationSeconds)}</span>
              </div>
            </div>
            
            <div className="flex items-center justify-center space-x-2.5 rtl:space-x-reverse border-l rtl:border-r rtl:border-l-0 border-purple-500/30 theme-light:border-purple-300 pl-2 rtl:pr-2">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 editor-stats-icon-bg-lines shadow-sm">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div className="text-right rtl:text-right ltr:text-left">
                <span className="text-[10px] editor-stats-label font-bold block">{isAr ? 'عدد الأسطر' : 'Total Lines'}</span>
                <span className="text-xs font-black editor-stats-val block">{totalLines} {isAr ? 'سطر' : 'lines'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Tabbed Workspace (Subtitles vs Character Matrix) */}
        <div className="lg:col-span-7 space-y-4">
          {/* 3-Tab Workspace Switcher Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 glass-panel p-2.5 rounded-2xl border border-purple-500/25 shadow-md" dir={isAr ? 'rtl' : 'ltr'}>
            <div className="flex flex-wrap items-center gap-2">
              {/* Tab 1: Subtitle Script */}
              <button
                type="button"
                onClick={() => setActiveWorkspaceTab('subtitles')}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
                  activeWorkspaceTab === 'subtitles'
                    ? 'bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25 border border-purple-400/40'
                    : 'text-slate-400 hover:text-white hover:bg-purple-950/40 border border-transparent'
                }`}
              >
                <Languages className="w-4 h-4 text-purple-200" />
                <span>{isAr ? 'أسطر الترجمة' : 'Subtitle Script'}</span>
                <span className="px-2 py-0.5 rounded-full bg-black/40 text-[10px] font-bold text-purple-200">
                  {totalLines}
                </span>
              </button>

              {/* Tab 2: Visual Signs & OCR */}
              <button
                type="button"
                onClick={() => setActiveWorkspaceTab('visual_signs')}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
                  activeWorkspaceTab === 'visual_signs'
                    ? 'bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25 border border-purple-400/40'
                    : 'text-slate-400 hover:text-white hover:bg-purple-950/40 border border-transparent'
                }`}
              >
                <Eye className="w-4 h-4 text-indigo-300" />
                <span>{isAr ? 'نصوص ولافتات المشهد' : 'Visual Signs & OCR'}</span>
                <span className="px-2 py-0.5 rounded-full bg-black/40 text-[10px] font-bold text-indigo-300">
                  {visualSigns.length}
                </span>
              </button>

              {/* Tab 3: Character Glossary Matrix */}
              <button
                type="button"
                onClick={() => setActiveWorkspaceTab('characters')}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
                  activeWorkspaceTab === 'characters'
                    ? 'bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25 border border-purple-400/40'
                    : 'text-slate-400 hover:text-white hover:bg-purple-950/40 border border-transparent'
                }`}
              >
                <Users className="w-4 h-4 text-pink-300" />
                <span>{isAr ? 'مصفوفة الشخصيات' : 'Character Matrix'}</span>
                <span className="px-2 py-0.5 rounded-full bg-black/40 text-[10px] font-bold text-pink-300">
                  {characters.length}
                </span>
              </button>
            </div>

            <div className="hidden xl:flex items-center gap-2 px-3 text-[11px] font-bold text-purple-300/80">
              {activeWorkspaceTab === 'subtitles' ? (
                <span>{isAr ? 'توقيت وتعديل أسطر الحوار' : 'Millisecond timing & 3-language editor'}</span>
              ) : activeWorkspaceTab === 'visual_signs' ? (
                <span>{isAr ? 'قراءة وترجمة لافتات وعناوين الحلقة' : 'Full-video visual signs & titles'}</span>
              ) : (
                <span>{isAr ? 'تعديل وتوحيد أسماء الشخصيات' : 'Batch replace character names in script'}</span>
              )}
            </div>
          </div>

          {/* TAB 1: SUBTITLE SCRIPT */}
          {activeWorkspaceTab === 'subtitles' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between glass-panel px-5 py-3.5 rounded-2xl border border-slate-800 theme-light:border-purple-600" dir={isAr ? 'rtl' : 'ltr'}>
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <Languages className="w-5 h-5 text-purple-400 theme-light:text-purple-700" />
              <h3 className="text-sm font-black text-white theme-light:text-slate-950">
                {isAr ? 'مساحة تحرير الترجمة الكلاسيكية' : 'Compact 3-Field Line Editor'}
              </h3>
            </div>
            <span className="text-xs text-purple-300 theme-light:text-purple-900 font-extrabold">
              Japanese • English • Arabic
            </span>
          </div>

          {/* Empty Subtitle State with 1-Click Trigger */}
          {subtitles.length === 0 && (
            <div className="glass-panel p-8 sm:p-12 rounded-3xl border border-purple-500/40 text-center space-y-6 my-4 shadow-xl shadow-purple-950/30">
              <div className="w-16 h-16 mx-auto rounded-full bg-purple-900/40 border border-purple-500/50 flex items-center justify-center text-purple-300">
                <Cpu className="w-8 h-8 text-pink-300 animate-pulse" />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-black text-white">
                  {isAr ? 'لم يتم استخراج الترجمة بعد لهذا الفيديو' : 'No Subtitles Extracted Yet for this Video'}
                </h3>
                <p className="text-sm text-purple-200 theme-light:text-purple-800 max-w-lg mx-auto leading-relaxed">
                  {isAr
                    ? 'ملف الفيديو متوفر وجاهز على الخادم. يمكنك الآن تشغيل نموذج الذكاء الاصطناعي لاستخراج الصوت الياباني، تقسيمه وتوليد الترجمة العربية والإنجليزية فوراً.'
                    : 'The video is ready on the server. You can trigger the AI pipeline now to extract Japanese audio, segment chunks, and generate Arabic and English subtitles.'}
                </p>
              </div>

              {isProcessingAI ? (
                <div className="max-w-md mx-auto space-y-3 p-4 rounded-2xl bg-purple-950/50 border border-purple-500/30">
                  <div className="flex justify-between text-xs font-black text-purple-200">
                    <span>{processingStatusText || (isAr ? 'جاري المعالجة...' : 'Processing...')}</span>
                    <span>{processingProgress}%</span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden border border-purple-500/30">
                    <div
                      className="bg-gradient-to-r from-purple-500 via-pink-500 to-indigo-500 h-full transition-all duration-300"
                      style={{ width: `${processingProgress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <button
                  onClick={handleStartAIProcessing}
                  className="inline-flex items-center space-x-2 rtl:space-x-reverse px-8 py-4 rounded-2xl bg-gradient-to-r from-purple-700 via-pink-600 to-indigo-700 text-white font-black text-base shadow-xl shadow-purple-500/40 hover:scale-105 transition border-2 border-purple-400"
                >
                  <Sparkles className="w-5 h-5 text-pink-200" />
                  <span>{isAr ? 'بدء تفريغ الصوت وتوليد الترجمة الذكية الآن' : 'Start Audio Extraction & AI Transcription Now'}</span>
                </button>
              )}
            </div>
          )}

          {/* Subtitle Line Cards */}
          <div className="space-y-3">
            {subtitles.map((sub, idx) => {
              const isActive = activeSubId === sub.id;
              return (
                <div
                  key={sub.id}
                  className={`glass-panel p-4 rounded-2xl border transition shadow-md space-y-3 ${
                    isActive
                      ? 'border-purple-500 bg-purple-950/40 theme-light:bg-purple-100 shadow-purple-500/20'
                      : 'border-slate-800 theme-light:border-purple-300 hover:border-purple-500/50'
                  }`}
                >
                  {/* Line Header & Millisecond-Accurate Timestamp */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5" dir={isAr ? 'rtl' : 'ltr'}>
                    <div className="flex items-center flex-wrap gap-2">
                      {/* Play line button */}
                      <button
                        type="button"
                        onClick={() => handleSelectLine(sub)}
                        className="flex items-center space-x-1.5 rtl:space-x-reverse px-2.5 py-1.5 rounded-xl bg-purple-950 theme-light:bg-purple-700 text-white border border-purple-500/40 theme-light:border-purple-800 font-mono text-xs font-black shadow-sm wizard-white-text transition hover:scale-105 cursor-pointer"
                        title={isAr ? 'تشغيل المقطع من البداية' : 'Play line from start'}
                      >
                        <Volume2 className="w-3.5 h-3.5 text-pink-300 shrink-0" />
                        <span>#{idx + 1}</span>
                      </button>

                      {/* Editable Timings Container with Start, End and Green Tick Save */}
                      <div className="flex items-center space-x-1.5 rtl:space-x-reverse px-2.5 py-1 rounded-xl bg-slate-950/80 theme-light:bg-white border border-purple-500/30 theme-light:border-purple-400 font-mono text-xs shadow-inner">
                        <Clock className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                        
                        {/* Start Time Input */}
                        <input
                          type="text"
                          dir="ltr"
                          value={timingDrafts[sub.id]?.startTime !== undefined ? timingDrafts[sub.id].startTime : (sub.startTime || '00:00:00,000')}
                          onChange={(e) => handleTimingDraftChange(sub.id, 'startTime', e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') handleSaveTiming(sub.id); }}
                          placeholder="00:00:00,000"
                          className="w-24 bg-transparent text-center text-purple-200 theme-light:text-purple-950 font-bold font-mono text-[11px] outline-none border-b border-transparent focus:border-pink-500 transition px-0.5"
                          title={isAr ? 'توقيت البداية (ساعة:دقيقة:ثانية,جزء)' : 'Start time (HH:MM:SS,mmm)'}
                        />

                        <span className="text-pink-400 font-black">→</span>

                        {/* End Time Input */}
                        <input
                          type="text"
                          dir="ltr"
                          value={timingDrafts[sub.id]?.endTime !== undefined ? timingDrafts[sub.id].endTime : (sub.endTime || '00:00:02,000')}
                          onChange={(e) => handleTimingDraftChange(sub.id, 'endTime', e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') handleSaveTiming(sub.id); }}
                          placeholder="00:00:00,000"
                          className="w-24 bg-transparent text-center text-purple-200 theme-light:text-purple-950 font-bold font-mono text-[11px] outline-none border-b border-transparent focus:border-pink-500 transition px-0.5"
                          title={isAr ? 'توقيت النهاية (ساعة:دقيقة:ثانية,جزء)' : 'End time (HH:MM:SS,mmm)'}
                        />

                        {/* Small Green Tick Button to Save Timing */}
                        <button
                          type="button"
                          onClick={() => handleSaveTiming(sub.id)}
                          className={`p-1 rounded-lg transition-all shadow-sm flex items-center justify-center cursor-pointer ${
                            timingDrafts[sub.id]?.isDirty
                              ? 'bg-emerald-500 text-white hover:bg-emerald-400 scale-110 ring-2 ring-emerald-300 animate-pulse'
                              : 'bg-emerald-600/80 hover:bg-emerald-500 text-white'
                          }`}
                          title={isAr ? 'حفظ تعديل التوقيت (اضغط للحفظ)' : 'Save timing changes'}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </button>
                      </div>
                    </div>

                    {/* Arabic Localized Approved Button with PURE WHITE CIRCLE ICON */}
                    <button
                      type="button"
                      title={sub.approved ? (isAr ? 'انقر لإلغاء الاعتماد' : 'Click to unapprove') : (isAr ? 'انقر للاعتماد' : 'Click to approve')}
                      onClick={() => handleToggleApproved(sub.id)}
                      className={`inline-flex items-center space-x-1.5 rtl:space-x-reverse px-4 py-1.5 rounded-full text-xs font-black transition shadow-md wizard-white-text ${
                        sub.approved
                          ? 'bg-emerald-600 text-white border-2 border-emerald-400'
                          : 'bg-purple-950 theme-light:bg-purple-800 text-white border-2 border-purple-400/60 hover:bg-purple-800'
                      }`}
                    >
                      {sub.approved ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-white" />
                          <span className="text-white font-black">{isAr ? 'معتمدة' : 'Approved'}</span>
                        </>
                      ) : (
                        <>
                          <Circle className="w-4 h-4 text-white stroke-[2.5]" />
                          <span className="text-white font-black">{isAr ? 'اعتماد الترجمة' : 'Human Check'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Compact 3 Fields with Same-Line Labels */}
                  <div className="space-y-2 text-xs">
                    
                    {/* Field 1: Japanese (Inline - ALWAYS LTR) */}
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <span className={`w-24 shrink-0 font-black uppercase text-purple-400 theme-light:text-purple-950 text-[11px] ${isAr ? 'text-right font-tahoma-arabic' : 'text-left'}`}>
                        {isAr ? 'اليابانية:' : 'Japanese:'}
                      </span>
                      <input
                        type="text"
                        dir="ltr"
                        value={sub.japaneseText || ''}
                        onChange={(e) => handleJapaneseChange(sub.id, e.target.value)}
                        className="flex-1 bg-slate-950 theme-light:bg-white border border-purple-500/40 theme-light:border-purple-400 rounded-xl px-3 py-2 text-xs text-purple-200 theme-light:text-slate-950 font-bold outline-none focus:border-purple-500 transition shadow-sm text-left font-sans"
                      />
                    </div>

                    {/* Field 2: English (Inline - ALWAYS LTR) */}
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <span className={`w-24 shrink-0 font-black uppercase text-slate-300 theme-light:text-purple-950 text-[11px] ${isAr ? 'text-right font-tahoma-arabic' : 'text-left'}`}>
                        {isAr ? 'الإنجليزية:' : 'English:'}
                      </span>
                      <input
                        type="text"
                        dir="ltr"
                        value={sub.englishText || ''}
                        onChange={(e) => handleEnglishChange(sub.id, e.target.value)}
                        placeholder={isAr ? 'أدخل الترجمة الإنجليزية...' : 'Enter English translation...'}
                        className="flex-1 bg-slate-950 theme-light:bg-white border border-slate-700 theme-light:border-purple-400 rounded-xl px-3 py-2 text-xs text-white theme-light:text-slate-950 font-bold outline-none focus:border-purple-500 transition shadow-sm text-left font-sans"
                      />
                    </div>

                    {/* Field 3: Arabic (Inline - ALWAYS RTL) */}
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <span className={`w-24 shrink-0 font-black uppercase text-pink-400 theme-light:text-purple-950 text-[11px] ${isAr ? 'text-right font-tahoma-arabic' : 'text-left'}`}>
                        {isAr ? 'العربية:' : 'Arabic:'}
                      </span>
                      <input
                        type="text"
                        dir="rtl"
                        value={sub.arabicText || ''}
                        onChange={(e) => handleArabicChange(sub.id, e.target.value)}
                        placeholder="أدخل الترجمة العربية..."
                        className="flex-1 font-tahoma-arabic bg-slate-950 theme-light:bg-white border border-slate-700 theme-light:border-purple-400 rounded-xl px-3 py-2 text-xs text-white theme-light:text-slate-950 font-bold outline-none focus:border-pink-500 transition text-right shadow-sm"
                      />
                    </div>

                  </div>

                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: VISUAL SIGNS & OCR */}
      {activeWorkspaceTab === 'visual_signs' && (
        <div className="space-y-4">
          <VisualSignsMatrix
            visualSigns={visualSigns}
            onSeek={(sec) => {
              if (videoRef.current) {
                videoRef.current.currentTime = sec;
                videoRef.current.play();
              }
            }}
            onAddToSubtitles={handleAddSignToSubtitles}
            onUpdateSign={handleUpdateVisualSign}
            onDetectVisualSigns={handleDetectVisualSigns}
            isDetecting={isDetectingVisualSigns}
            isAdding={isAddingSignToSubtitles}
            lang={lang}
          />
        </div>
      )}

      {/* TAB 3: CHARACTER MATRIX */}
      {activeWorkspaceTab === 'characters' && (
        <div className="space-y-4">
          <CharacterMatrix
            characters={characters}
            onSaveCharacter={handleSaveCharacter}
            onDetectCharacters={handleDetectCharacters}
            isDetecting={isDetectingCharacters}
            isSaving={isSavingCharacter}
            lang={lang}
          />
        </div>
      )}
    </div>

  </div>

      {/* DELETE PROJECT CONFIRMATION MODAL */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="w-full max-w-md glass-panel p-6 sm:p-8 rounded-3xl border border-rose-500/30 text-center space-y-5 shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-xl font-bold text-white theme-light:text-slate-950">
                {isAr ? 'تأكيد حذف المشروع' : 'Confirm Project Deletion'}
              </h3>
              <p className="text-xs text-rose-300 theme-light:text-rose-700 mt-2 leading-relaxed font-semibold">
                {isAr
                  ? 'هل أنت تأكد من أنك تريد حذف هذا المشروع؟ سيتم حذف جميع الملفات نهائياً بما في ذلك الفيديو والصوت وملف الترجمة.'
                  : 'Are you sure you want to delete this project? All associated media files (video, audio track, and SRT subtitles) will be permanently deleted from the server.'}
              </p>
            </div>

            <div className="flex items-center space-x-3 rtl:space-x-reverse pt-2">
              <button
                disabled={isDeleting}
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-3 bg-slate-900 theme-light:bg-slate-100 border border-slate-700 theme-light:border-slate-300 text-slate-300 theme-light:text-slate-800 rounded-xl text-xs font-semibold transition"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                disabled={isDeleting}
                onClick={handleDeleteProject}
                className="flex-1 py-3 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-lg shadow-rose-500/30 transition flex items-center justify-center space-x-1.5 wizard-white-text"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeleting ? (isAr ? 'جاري الحذف...' : 'Deleting...') : (isAr ? 'حذف المشروع' : 'Delete Project')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESUBTITLE MODAL */}
      <ReSubtitleModal
        isOpen={showReSubtitleModal}
        onClose={() => setShowReSubtitleModal(false)}
        project={project}
        videoDurationSeconds={videoDurationSeconds}
        isAr={isAr}
        onComplete={(updatedProject) => {
          setProject(updatedProject);
          setSubtitles(updatedProject.subtitles || []);
          setShowReSubtitleModal(false);
          setToastMsg(isAr ? 'تمت إعادة معالجة الأجزاء المحددة بنجاح!' : 'Selected chunks re-processed successfully!');
          setTimeout(() => setToastMsg(null), 3000);
        }}
      />

      {/* EXPORT MODAL */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="w-full max-w-md glass-panel p-6 sm:p-8 rounded-3xl border border-purple-500/40 space-y-6 shadow-2xl" dir={isAr ? 'rtl' : 'ltr'}>
            <div className="flex items-center justify-between border-b border-purple-500/20 pb-4">
              <h3 className="text-xl font-black text-white theme-light:text-slate-950">
                {isAr ? 'تصدير وتنزيل ملف الترجمة' : 'Export Subtitle File'}
              </h3>
              <button
                onClick={() => setShowExportModal(false)}
                className="text-slate-300 hover:text-white bg-purple-950 theme-light:bg-purple-800 p-2 rounded-full border border-purple-500/40 transition shadow-md"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="space-y-5 text-xs font-bold">
              <div>
                <label className="block text-purple-200 theme-light:text-purple-950 font-black mb-2">
                  {isAr ? '1. اختر لغة الملف' : '1. Select Subtitle Language'}
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {['ar', 'en', 'ja'].map(l => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setExportLang(l)}
                      className={`py-3 px-2 rounded-2xl border-2 text-center font-black text-xs transition shadow-md wizard-white-text ${
                        exportLang === l
                          ? 'bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 text-white border-purple-300 scale-[1.03] shadow-purple-500/30'
                          : 'bg-purple-950 theme-light:bg-purple-800 text-white border-purple-400/80 hover:bg-purple-900'
                      }`}
                    >
                      {l === 'ar' ? (isAr ? 'العربية' : 'Arabic') : l === 'en' ? (isAr ? 'الإنجليزية' : 'English') : (isAr ? 'اليابانية' : 'Japanese')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-purple-200 theme-light:text-purple-950 font-black mb-2">
                  {isAr ? '2. اختر صيغة الملف' : '2. Select Export Format'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {['srt', 'vtt', 'ass', 'ssa'].map(f => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setExportFormat(f)}
                      className={`py-3 rounded-2xl border-2 text-center font-black uppercase text-xs sm:text-sm transition shadow-md wizard-white-text ${
                        exportFormat === f
                          ? 'bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 text-white border-purple-300 scale-[1.03] shadow-purple-500/30'
                          : 'bg-purple-950 theme-light:bg-purple-800 text-white border-purple-400/80 hover:bg-purple-900'
                      }`}
                    >
                      .{f}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 rtl:space-x-reverse pt-4 border-t border-purple-500/20">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="px-6 py-3 rounded-2xl bg-purple-950 theme-light:bg-purple-800 text-white font-black text-xs border-2 border-purple-400/80 hover:bg-purple-900 transition shadow-md wizard-white-text"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleTriggerExport(e);
                }}
                className="px-7 py-3 rounded-2xl bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 hover:scale-105 text-white font-black text-xs sm:text-sm shadow-xl shadow-purple-500/25 border border-purple-400/40 transition wizard-white-text"
              >
                {isAr ? 'تحميل الملف الآن' : 'Download File Now'}
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Floating Scroll to Top Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={scrollToTop}
          className="fixed bottom-8 right-8 rtl:right-auto rtl:left-8 z-50 p-3 sm:p-3.5 rounded-full bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 text-white shadow-2xl border-2 border-purple-300/60 hover:scale-110 active:scale-95 transition-all cursor-pointer group flex items-center justify-center animate-bounce"
          style={{ animationIterationCount: 3 }}
          title={isAr ? 'الصعود لأعلى الصفحة' : 'Scroll to top'}
          aria-label="Scroll to top"
        >
          <ChevronUp className="w-6 h-6 stroke-[3] group-hover:-translate-y-0.5 transition-transform" />
        </button>
      )}
    </div>
  );
}

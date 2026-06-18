'use client';

import { useState, useEffect } from 'react';

interface FormData {
  caseId: string;
  customerId: string;
  issueType: string;
  caseDetails: string;
  amount: string;
  language: string;
  tone: string;
  riskLevel: string;
}

interface GeneratedOutput {
  customerReply: string;
  internalNote: string;
  escalationChecklist: string[];
  recommendedStatus: string;
  assignedTeam: string;
  highRiskWarning: string | null;
}

interface HistoryEntry {
  id: string;
  caseId: string;
  issueType: string;
  riskLevel: string;
  ts: string;
  output: GeneratedOutput;
}

const ISSUE_TYPES = [
  '付款状态查询',
  '付款记录缺失',
  '账户验证问题',
  '促销或奖金争议',
  '账户登录问题',
];

const LANGUAGES = [
  { value: 'zh', label: '中文' },
  { value: 'ms', label: 'Bahasa Melayu' },
  { value: 'en', label: 'English' },
];

const TONES = [
  { value: '专业', label: '专业' },
  { value: '友善', label: '友善' },
  { value: '坚定且依据规定', label: '坚定且依据规定' },
  { value: '简短直接', label: '简短直接' },
  { value: '亲切本土', label: '亲切本土' },
  { value: '口语随性', label: '口语随性' },
  { value: '道歉优先', label: '道歉优先' },
];

const RISK_LEVELS = [
  { value: '低', label: '低 (Low)' },
  { value: '中', label: '中 (Medium)' },
  { value: '高', label: '高 (High)' },
  { value: '紧急', label: '紧急 (Critical)' },
];

const BLANK_FORM: FormData = {
  caseId: '',
  customerId: '',
  issueType: ISSUE_TYPES[0],
  caseDetails: '',
  amount: '',
  language: 'zh',
  tone: '专业',
  riskLevel: '中',
};

const SAMPLE_FORM: FormData = {
  caseId: 'CS-2024-08831',
  customerId: 'MEM-44920',
  issueType: '付款记录缺失',
  caseDetails: '客户表示于 2024 年 6 月 12 日通过网银转账的付款（参考号 TXN-992841，金额 $580）48 小时后仍未反映在账户余额中。之前通过在线聊天联系客服未能解决，现要求紧急跟进。',
  amount: '$580.00',
  language: 'zh',
  tone: '专业',
  riskLevel: '高',
};

const STORAGE_KEY = 'srg_history';

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistory(entries: HistoryEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, 5)));
  } catch {}
}

function getStatusStyle(status: string) {
  const s = status.toLowerCase();
  if (s.includes('escalat') || s.includes('升级') || s.includes('dieskal')) {
    return 'text-red-400 bg-red-400/10 border border-red-400/25';
  }
  if (s.includes('上报') || s.includes('sedia') || s.includes('pending escal')) {
    return 'text-amber-400 bg-amber-400/10 border border-amber-400/25';
  }
  if (s.includes('progress') || s.includes('处理中') || s.includes('dalam proses')) {
    return 'text-blue-400 bg-blue-400/10 border border-blue-400/25';
  }
  return 'text-[#7777a0] bg-[#7777a0]/10 border border-[#7777a0]/25';
}

function getRiskBadge(risk: string) {
  if (risk === '紧急' || risk === 'Critical') return 'text-red-400 bg-red-400/10 border border-red-400/25';
  if (risk === '高' || risk === 'High') return 'text-amber-400 bg-amber-400/10 border border-amber-400/25';
  if (risk === '中' || risk === 'Medium') return 'text-blue-400 bg-blue-400/10 border border-blue-400/25';
  return 'text-[#7777a0] bg-[#7777a0]/10 border border-[#7777a0]/25';
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="text-[11px] text-[#7777a0] hover:text-[#C9A355] transition-colors px-2 py-0.5 rounded border border-transparent hover:border-[#C9A355]/25 flex items-center gap-1"
    >
      {copied ? (
        <>
          <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
          已复制
        </>
      ) : (
        <>
          <svg width="10" height="11" viewBox="0 0 10 11" fill="none"><rect x="3" y="3" width="6" height="7.5" rx="1" stroke="currentColor" strokeWidth="1"/><path d="M1 7.5V1.5A1 1 0 012 .5h5" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/></svg>
          复制
        </>
      )}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-[11px] text-[#7777a0]">{label}</label>
      {children}
    </div>
  );
}

const inputCls =
  'w-full bg-[#0d0d17] border border-[#C9A355]/20 rounded text-[#ddddf0] text-[13px] px-3 py-[7px] outline-none focus:border-[#C9A355]/50 focus:ring-1 focus:ring-[#C9A355]/10 transition-colors placeholder-[#3a3a60]';

export default function Page() {
  const [form, setForm] = useState<FormData>(BLANK_FORM);
  const [output, setOutput] = useState<GeneratedOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  const update =
    (key: keyof FormData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const clearForm = () => {
    setForm(BLANK_FORM);
    setOutput(null);
    setError(null);
    setChecked(new Set());
    setActiveId(null);
  };

  const loadSample = () => {
    setForm(SAMPLE_FORM);
    setOutput(null);
    setError(null);
    setChecked(new Set());
    setActiveId(null);
  };

  const generate = async () => {
    if (!form.caseDetails.trim()) return;
    setLoading(true);
    setError(null);
    setChecked(new Set());
    setActiveId(null);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error('failed');
      const data: GeneratedOutput = await res.json();
      if ((data as { error?: string }).error) throw new Error();
      setOutput(data);

      const entry: HistoryEntry = {
        id: Date.now().toString(),
        caseId: form.caseId || '—',
        issueType: form.issueType,
        riskLevel: form.riskLevel,
        ts: new Date().toLocaleString('zh-CN', { hour12: false }),
        output: data,
      };
      const updated = [entry, ...history].slice(0, 5);
      setHistory(updated);
      saveHistory(updated);
    } catch {
      setError('生成失败，请重试。');
    } finally {
      setLoading(false);
    }
  };

  const sendEscalationEmail = async () => {
    if (!output) return;
    setEmailStatus('sending');
    try {
      const res = await fetch('/api/escalate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseId: form.caseId,
          customerId: form.customerId,
          issueType: form.issueType,
          riskLevel: form.riskLevel,
          assignedTeam: output.assignedTeam,
          recommendedStatus: output.recommendedStatus,
          internalNote: output.internalNote,
          escalationChecklist: output.escalationChecklist,
          highRiskWarning: output.highRiskWarning,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error);
      setEmailStatus('sent');
      setTimeout(() => setEmailStatus('idle'), 4000);
    } catch {
      setEmailStatus('error');
      setTimeout(() => setEmailStatus('idle'), 4000);
    }
  };

  const toggleCheck = (i: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });

  const loadFromHistory = (entry: HistoryEntry) => {
    setOutput(entry.output);
    setChecked(new Set());
    setActiveId(entry.id);
    setError(null);
  };

  return (
    <main className="min-h-screen bg-[#0a0a14] p-6 space-y-4">

      {/* ── Main tool card ── */}
      <div className="max-w-[1160px] mx-auto rounded-xl overflow-hidden border border-[#C9A355]/20 bg-[#11111c]">

        {/* Header */}
        <div className="bg-[#18182c] border-b border-[#C9A355]/15 px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M9 1L16.5 5.25V12.75L9 17L1.5 12.75V5.25L9 1Z" stroke="#C9A355" strokeWidth="1.2" strokeLinejoin="round"/>
              <path d="M9 6L12 7.75V11.25L9 13L6 11.25V7.75L9 6Z" fill="#C9A355" fillOpacity="0.3" stroke="#C9A355" strokeWidth="0.8"/>
            </svg>
            <span className="text-[14px] font-medium text-[#e0e0f0] tracking-wide">客服回复生成器</span>
          </div>
          <span className="text-[11px] text-[#555575] bg-white/[0.03] border border-white/[0.07] px-3 py-1 rounded">
            仅供内部使用
          </span>
        </div>

        {/* Body */}
        <div className="flex min-h-[600px]">

          {/* LEFT — Form */}
          <div className="w-[400px] shrink-0 p-6 border-r border-[#C9A355]/10 flex flex-col gap-3.5">

            <div className="flex items-center justify-between">
              <p className="text-[11px] text-[#C9A355] tracking-wide">案件信息</p>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={loadSample}
                  className="text-[11px] text-[#7777a0] hover:text-[#C9A355] transition-colors px-2 py-0.5 rounded border border-[#7777a0]/20 hover:border-[#C9A355]/30"
                >
                  示例案件
                </button>
                <button
                  onClick={clearForm}
                  className="text-[11px] text-[#7777a0] hover:text-[#C9A355] transition-colors px-2 py-0.5 rounded border border-[#7777a0]/20 hover:border-[#C9A355]/30"
                >
                  清空
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="案件编号">
                <input className={inputCls} value={form.caseId} onChange={update('caseId')} placeholder="CS-2024-00001" />
              </Field>
              <Field label="客户参考编号">
                <input className={inputCls} value={form.customerId} onChange={update('customerId')} placeholder="MEM-00000" />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="问题类型">
                <select className={inputCls} value={form.issueType} onChange={update('issueType')}>
                  {ISSUE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="风险等级">
                <select className={inputCls} value={form.riskLevel} onChange={update('riskLevel')}>
                  {RISK_LEVELS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </Field>
            </div>

            <Field label="案件详情">
              <textarea
                className={`${inputCls} resize-none`}
                rows={5}
                value={form.caseDetails}
                onChange={update('caseDetails')}
                placeholder="请描述客户问题的详情…"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="涉及金额">
                <input className={inputCls} value={form.amount} onChange={update('amount')} placeholder="如: $250.00" />
              </Field>
              <Field label="语言">
                <select className={inputCls} value={form.language} onChange={update('language')}>
                  {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                </select>
              </Field>
            </div>

            <Field label="回复语气">
              <select className={inputCls} value={form.tone} onChange={update('tone')}>
                {TONES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </Field>

            <button
              onClick={generate}
              disabled={loading || !form.caseDetails.trim()}
              className="mt-auto w-full bg-[#C9A355]/10 border border-[#C9A355]/35 text-[#C9A355] text-[13px] font-medium py-2.5 rounded-lg hover:bg-[#C9A355]/20 active:scale-[0.99] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="w-3.5 h-3.5 border border-[#C9A355]/30 border-t-[#C9A355] rounded-full animate-spin inline-block" />
                  生成中…
                </>
              ) : '✦ 生成回复'}
            </button>
          </div>

          {/* RIGHT — Output */}
          <div className="flex-1 p-6 overflow-y-auto">

            {error && (
              <div className="mb-4 text-[12px] text-red-400 bg-red-400/10 border border-red-400/20 rounded px-3 py-2.5">
                {error}
              </div>
            )}

            {!output && !error && !loading && (
              <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
                <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true" className="opacity-15">
                  <rect x="4" y="4" width="32" height="32" rx="6" stroke="#C9A355" strokeWidth="1.5"/>
                  <path d="M12 14h16M12 20h10M12 26h7" stroke="#C9A355" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
                <p className="text-[12.5px] text-[#44445a] leading-relaxed">
                  填写左侧案件信息<br />点击「生成回复」开始
                </p>
              </div>
            )}

            {loading && (
              <div className="flex flex-col items-center justify-center h-full gap-4">
                <div className="w-6 h-6 border border-[#C9A355]/30 border-t-[#C9A355] rounded-full animate-spin" />
                <p className="text-[12px] text-[#555575]">正在生成，请稍候…</p>
              </div>
            )}

            {output && !loading && (
              <div className="space-y-4">

                {/* High-risk warning */}
                {output.highRiskWarning && (
                  <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0 mt-0.5" aria-hidden="true">
                      <path d="M8 1L15 14H1L8 1Z" stroke="#f87171" strokeWidth="1.2" strokeLinejoin="round"/>
                      <path d="M8 6v3.5M8 11.5v.5" stroke="#f87171" strokeWidth="1.2" strokeLinecap="round"/>
                    </svg>
                    <p className="text-[12.5px] text-red-300 leading-relaxed">{output.highRiskWarning}</p>
                  </div>
                )}

                {/* Escalation email button */}
                {(form.riskLevel === '高' || form.riskLevel === '紧急') && (
                  <div className="flex items-center justify-between bg-red-500/5 border border-red-500/20 rounded-lg px-4 py-2.5">
                    <span className="text-[12px] text-red-300">此案件需要上报主管</span>
                    <button
                      onClick={sendEscalationEmail}
                      disabled={emailStatus === 'sending' || emailStatus === 'sent'}
                      className="flex items-center gap-1.5 text-[12px] px-3 py-1.5 rounded border transition-all disabled:cursor-not-allowed
                        bg-red-500/10 border-red-500/35 text-red-300 hover:bg-red-500/20
                        disabled:opacity-50"
                    >
                      {emailStatus === 'sending' && (
                        <span className="w-3 h-3 border border-red-300/30 border-t-red-300 rounded-full animate-spin inline-block" />
                      )}
                      {emailStatus === 'sent' && (
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      )}
                      {emailStatus === 'idle' && (
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><rect x="1" y="2" width="10" height="8" rx="1.5" stroke="currentColor" strokeWidth="1"/><path d="M1 4l5 3 5-3" stroke="currentColor" strokeWidth="1"/></svg>
                      )}
                      {emailStatus === 'sending' ? '发送中…' : emailStatus === 'sent' ? '已发送' : emailStatus === 'error' ? '发送失败，重试' : '发送升级邮件'}
                    </button>
                  </div>
                )}

                {/* Status strip */}
                <div className="flex items-center gap-3 bg-[#C9A355]/[0.05] border border-[#C9A355]/15 rounded-lg px-4 py-2.5 flex-wrap gap-y-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] text-[#7777a0]">建议状态</span>
                    <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded ${getStatusStyle(output.recommendedStatus)}`}>
                      {output.recommendedStatus}
                    </span>
                  </div>
                  <div className="ml-auto flex items-center gap-2.5">
                    <span className="text-[11px] text-[#7777a0]">指派团队</span>
                    <span className="text-[12px] text-[#e0e0f0] font-medium">{output.assignedTeam}</span>
                  </div>
                </div>

                {/* Customer reply */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] text-[#C9A355]">给客户的回复</span>
                    <CopyButton text={output.customerReply} />
                  </div>
                  <div className="bg-[#0d0d17] border border-[#C9A355]/12 rounded-md p-4 text-[13px] text-[#c0c0d8] leading-relaxed whitespace-pre-wrap">
                    {output.customerReply}
                  </div>
                </div>

                {/* Internal note */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] text-[#C9A355]">内部备注</span>
                    <CopyButton text={output.internalNote} />
                  </div>
                  <div className="bg-[#0d0d17] border border-[#C9A355]/10 border-l-2 border-l-[#C9A355]/45 rounded-r-md p-4 text-[13px] text-[#c0c0d8] leading-relaxed">
                    {output.internalNote}
                  </div>
                </div>

                {/* Escalation checklist */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] text-[#C9A355]">升级处理清单</span>
                    <span className="text-[11px] text-[#555575]">
                      {checked.size} / {output.escalationChecklist.length} 已完成
                    </span>
                  </div>
                  <div className="bg-[#0d0d17] border border-[#C9A355]/12 rounded-md overflow-hidden">
                    {output.escalationChecklist.map((item, i) => (
                      <div
                        key={i}
                        onClick={() => toggleCheck(i)}
                        className="flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-white/[0.018] transition-colors border-b border-white/[0.04] last:border-0 select-none"
                      >
                        <div className={`mt-[3px] w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-all ${checked.has(i) ? 'bg-[#C9A355]/20 border-[#C9A355]/60' : 'border-[#C9A355]/30'}`}>
                          {checked.has(i) && (
                            <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
                              <path d="M1 3L3 5L7 1" stroke="#C9A355" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          )}
                        </div>
                        <span className={`text-[13px] leading-relaxed transition-colors ${checked.has(i) ? 'text-[#3a3a5a] line-through' : 'text-[#c0c0d8]'}`}>
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── History section ── */}
      {history.length > 0 && (
        <div className="max-w-[1160px] mx-auto">
          <div className="border border-[#C9A355]/12 rounded-xl bg-[#11111c] overflow-hidden">
            <div className="px-5 py-3 border-b border-[#C9A355]/10 flex items-center gap-2">
              <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">
                <circle cx="6.5" cy="6.5" r="5.5" stroke="#C9A355" strokeOpacity="0.6" strokeWidth="1"/>
                <path d="M6.5 3.5V6.5L8.5 8" stroke="#C9A355" strokeOpacity="0.6" strokeWidth="1" strokeLinecap="round"/>
              </svg>
              <span className="text-[11px] text-[#7777a0]">最近记录</span>
              <span className="text-[11px] text-[#444460] ml-1">（仅保存于浏览器）</span>
            </div>
            <div className="divide-y divide-white/[0.04]">
              {history.map((entry) => (
                <button
                  key={entry.id}
                  onClick={() => loadFromHistory(entry)}
                  className={`w-full flex items-center gap-4 px-5 py-3 text-left hover:bg-white/[0.02] transition-colors ${activeId === entry.id ? 'bg-[#C9A355]/[0.04]' : ''}`}
                >
                  <div className="shrink-0 w-1.5 h-1.5 rounded-full mt-0.5" style={{ background: activeId === entry.id ? '#C9A355' : 'rgba(201,163,85,0.25)' }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[12.5px] text-[#c0c0d8] font-medium truncate">{entry.issueType}</span>
                      {entry.caseId !== '—' && (
                        <span className="text-[11px] text-[#555575]">{entry.caseId}</span>
                      )}
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${getRiskBadge(entry.riskLevel)}`}>
                        {entry.riskLevel}
                      </span>
                      {entry.output.highRiskWarning && (
                        <span className="text-[10px] text-red-400">⚠ 高风险</span>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] text-[#444460] shrink-0">{entry.ts}</span>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="shrink-0 text-[#444460]" aria-hidden="true">
                    <path d="M4.5 2.5L8 6L4.5 9.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

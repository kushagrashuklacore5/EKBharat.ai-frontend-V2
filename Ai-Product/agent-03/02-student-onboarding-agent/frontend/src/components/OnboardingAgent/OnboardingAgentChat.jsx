import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../../auth/auth';
import AiCore from '../../command/AiCore';

// Suggestions follow the real import state; each one is sent to the agent as a normal message.
function contextualSuggestions(review, count) {
  if (!review) return count <= 2 ? ['How do I import students?', 'What fields does the system support?', 'Show all classrooms'] : ['How do I import students?', 'Show all classrooms'];
  if (review.state === 'failed') return ['Why was my file rejected?', 'What format should the file use?'];
  const cols = review.columns || [];
  const needs = cols.filter((c) => c.blocking).length;
  const issues = review.issues || [];
  const out = [];
  if (needs) out.push('Which columns need my decision?');
  out.push('Explain the column mappings');
  if (issues.some((i) => i.blocking && i.category !== 'duplicate' && i.rowNumber != null)) out.push('Why are some rows invalid?');
  if (issues.some((i) => i.category === 'duplicate')) out.push('Explain the duplicate records');
  if (review.approvalReady) out.push('Summarise the execution plan', 'What happens when I approve?');
  if (review.state === 'approved') out.push('What will the import create?');
  return out.slice(0, 4);
}

const BASE_URL = import.meta.env.VITE_API_URL || '';

// ─── Tool stage metadata ────────────────────────────────────────────────────
const TOOL_STAGES = {
  inspect_file:          { label: 'Inspecting workbook and worksheets',       step: 1 },
  suggest_mappings:      { label: 'Matching columns with database fields',    step: 2 },
  heal_records:          { label: 'Normalising phone numbers and dates',      step: 3 },
  propose_custom_fields: { label: 'Identifying unmapped columns',             step: 4 },
  validate_records:      { label: 'Validating student records',               step: 5 },
  detect_duplicates:     { label: 'Checking for duplicate entries',           step: 6 },
  auto_resolve_classrooms: { label: 'Verifying classroom assignments',        step: 7 },
  create_execution_plan: { label: 'Preparing import proposal',                step: 8 },
  record_approval:       { label: 'Recording administrative approval',        step: 1 },
  execute_import:        { label: 'Creating student accounts in LMS',         step: 2 },
  generate_report:       { label: 'Compiling completion report',              step: 3 },
  list_classrooms:       { label: 'Loading LMS classrooms',                   step: 1 },
  get_schema:            { label: 'Loading student schema',                   step: 1 },
  search_students:       { label: 'Searching student records',                step: 1 },
  update_mapping_decision: { label: 'Applying mapping corrections',           step: 1 },
  undo_mapping:          { label: 'Reverting mapping to previous state',       step: 1 },
  auto_map_remaining:    { label: 'Auto-mapping remaining columns',           step: 1 },
  selective_map:         { label: 'Selectively mapping specified columns',    step: 1 },
  skip_remaining_columns:{ label: 'Skipping remaining columns',               step: 1 },
  get_unmapped_columns:  { label: 'Analyzing columns needing attention',     step: 1 },
  create_custom_field:   { label: 'Creating custom field in database',        step: 1 },
  resolve_all_unmapped:  { label: 'Resolving all unmapped columns autonomously', step: 1 },
  batch_create_custom_fields: { label: 'Creating persistent custom fields',   step: 1 },
};

function getStageLabel(tool) {
  return TOOL_STAGES[tool]?.label || `Executing ${tool}`;
}

// ─── Status badge colours ──────────────────────────────────────────────────
const STATUS_COLORS = {
  mapped:    { bg: '#d1fae5', color: '#065f46', border: '#6ee7b7' },
  unmapped:  { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' },
  ambiguous: { bg: '#fef3c7', color: '#78350f', border: '#fcd34d' },
  new:       { bg: '#ede9fe', color: '#4c1d95', border: '#c4b5fd' },
  invalid:   { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' },
};

// ─── File helpers ──────────────────────────────────────────────────────────
function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#B99652" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>
      <polyline points="13 2 13 9 20 9"/>
    </svg>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────
export default function OnboardingAgentChat({ onFileUploaded, onImportCompleted, onMappingUpdated, onClose, currentReview }) {
  const { token } = useAuth();
  const [messages, setMessages] = useState([
    {
      role: 'assistant', type: 'message',
      text: 'Welcome to the Student Onboarding Agent.\n\nYou can upload an Excel file and I will autonomously map columns, validate records, detect duplicates, and import students into the database.\n\nType your instruction or upload a file to begin.',
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [thinkingTools, setThinkingTools] = useState([]);
  // Phase 1 — pending attachment queue
  const [pendingFiles, setPendingFiles] = useState([]);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const abortRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinkingTools]);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 100) + 'px';
  }, [input]);

  const appendMsg = useCallback((msg) => setMessages(prev => [...prev, msg]), []);

  // ── File selection → pending queue (NOT uploaded yet) ──────────────────
  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setPendingFiles(prev => [
      ...prev,
      ...files.filter(f => !prev.find(p => p.name === f.name && p.size === f.size)),
    ]);
    e.target.value = '';
  };

  const removePendingFile = (file) => {
    setPendingFiles(prev => prev.filter(f => f !== file));
  };

  // ── Actual upload (called when Send is clicked) ───────────────────────
  const uploadFile = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${BASE_URL}/api/agent/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json();
    if (data.ok) {
      setSessionId(data.sessionId);
      if (onFileUploaded) onFileUploaded(file, data);
      return { ok: true, sessionId: data.sessionId, fileName: data.fileName, linkedJobId: data.linkedJobId };
    }
    return { ok: false, error: data.error || 'Upload failed' };
  };

  // ── Send message ────────────────────────────────────────────────────────
  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    const hasText = !!text;
    const hasFiles = pendingFiles.length > 0;
    if ((!hasText && !hasFiles) || isLoading) return;

    setInput('');
    setIsLoading(true);

    // Show user message bubble
    appendMsg({
      role: 'user',
      type: 'message',
      text: [
        hasText ? text : '',
        hasFiles ? pendingFiles.map(f => `[${f.name}]`).join(' ') : '',
      ].filter(Boolean).join(' — '),
      attachments: hasFiles ? [...pendingFiles] : [],
    });

    // Upload all pending files first
    let uploadedSessionId = sessionId;
    const filesToSend = [...pendingFiles];
    setPendingFiles([]);

    for (const file of filesToSend) {
      appendMsg({ role: 'system', type: 'uploading', text: `Uploading ${file.name}...`, fileName: file.name });
      try {
        const result = await uploadFile(file);
        if (result.ok) {
          uploadedSessionId = result.sessionId;
          setSessionId(result.sessionId);
          // Replace uploading message with success
          setMessages(prev => {
            const copy = [...prev];
            const idx = copy.findLastIndex(m => m.type === 'uploading' && m.fileName === file.name);
            if (idx !== -1) {
              copy[idx] = { role: 'system', type: 'info', text: `${file.name} uploaded. Starting analysis...` };
            }
            return copy;
          });
        } else {
          setMessages(prev => {
            const copy = [...prev];
            const idx = copy.findLastIndex(m => m.type === 'uploading' && m.fileName === file.name);
            if (idx !== -1) copy[idx] = { role: 'system', type: 'error', text: `Upload failed: ${result.error}` };
            return copy;
          });
        }
      } catch {
        setMessages(prev => {
          const copy = [...prev];
          const idx = copy.findLastIndex(m => m.type === 'uploading' && m.fileName === file.name);
          if (idx !== -1) copy[idx] = { role: 'system', type: 'error', text: `Upload error for ${file.name}` };
          return copy;
        });
      }
    }

    if (!hasText && !hasFiles) {
      setIsLoading(false);
      return;
    }

    // Stream chat
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    try {
      const res = await fetch(`${BASE_URL}/api/agent/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          message: text || `Process the uploaded file`,
          sessionId: uploadedSessionId,
          currentReview: currentReview || null,
          linkedJobId: currentReview?.jobId || null,
        }),
        signal: abortRef.current.signal,
      });

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentTools = [];
      let stageCounter = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          let event;
          try { event = JSON.parse(line.slice(6)); } catch { continue; }

          if (event.type === 'tool_start') {
            stageCounter++;
            currentTools = [...currentTools, {
              name: event.tool,
              label: getStageLabel(event.tool),
              status: 'running',
              id: event.id,
              step: stageCounter,
            }];
            setThinkingTools([...currentTools]);
          } else if (event.type === 'tool_done') {
            currentTools = currentTools.map(t =>
              t.id === event.id ? { ...t, status: event.result?.ok ? 'done' : 'error', error: event.result?.error } : t
            );
            setThinkingTools([...currentTools]);
            appendMsg({ role: 'assistant', type: 'tool_result', tool: event.tool, result: event.result });
            // Phase 5 — sync mapping to parent if mapping updated
            if (['suggest_mappings', 'update_mapping_decision', 'undo_mapping', 'auto_map_remaining', 'selective_map', 'skip_remaining_columns', 'create_custom_field', 'resolve_all_unmapped', 'batch_create_custom_fields'].includes(event.tool) && onMappingUpdated) {
              onMappingUpdated(event.result?.data);
            }
            if (event.tool === 'execute_import' && event.result?.ok && onImportCompleted) {
              onImportCompleted(event.result?.data);
            }
          } else if (event.type === 'message') {
            setThinkingTools([]);
            currentTools = [];
            stageCounter = 0;
            appendMsg({ role: 'assistant', type: 'message', text: event.text });
          } else if (event.type === 'done') {
            setThinkingTools([]);
            currentTools = [];
            stageCounter = 0;
          } else if (event.type === 'error') {
            appendMsg({ role: 'system', type: 'error', text: event.message || 'An error occurred.' });
          }
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        appendMsg({ role: 'system', type: 'error', text: 'Connection error. Please try again.' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const canSend = !isLoading && (input.trim().length > 0 || pendingFiles.length > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'linear-gradient(180deg, #f7f7fd 0%, #f5f6fa 100%)', fontFamily: '"Inter", system-ui, -apple-system, sans-serif' }}>

      {/* ── Header ── */}
      <div style={{ background: 'radial-gradient(90% 160% at 0% 0%, rgba(101,88,232,.55) 0%, transparent 60%), radial-gradient(60% 120% at 100% 0%, rgba(22,166,161,.35) 0%, transparent 60%), linear-gradient(160deg, #26334a 0%, #1b2438 100%)', color: '#fff', padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, borderBottom: '1px solid rgba(143,134,255,.25)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <AiCore mood={isLoading ? (thinkingTools.length ? 'processing' : 'thinking') : 'idle'} size={40} />
          <div>
            <div style={{ fontFamily: '"Instrument Serif", Georgia, serif', fontSize: 21, lineHeight: 1, letterSpacing: 0.1 }}>Onboarding Copilot</div>
            <div style={{ fontSize: 11, color: isLoading ? '#7fd6c2' : '#b9bedc', marginTop: 3, maxWidth: 260, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{isLoading ? (thinkingTools.length ? 'Working with tools…' : 'Thinking…') : currentReview?.file?.name ? `Context: ${currentReview.file.name}` : 'Ask about your import'}</div>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} title="Minimize" style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer', padding: 4, borderRadius: 4, display: 'flex', alignItems: 'center' }}
            onMouseOver={e => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
            onMouseOut={e => { e.currentTarget.style.color = '#cbd5e1'; e.currentTarget.style.background = 'transparent'; }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        )}
      </div>

      {/* ── Messages area ── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {messages.map((msg, i) => (
          <MessageBubble key={i} msg={msg} onSendPrompt={text => sendMessage(text)} />
        ))}

        {/* Phase 2 — Dynamic processing stages */}
        {thinkingTools.length > 0 && (
          <ProcessingStages tools={thinkingTools} />
        )}

        {isLoading && thinkingTools.length === 0 && (
          <div style={{ display: 'flex', gap: 5, padding: '8px 0', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: '#94a3b8' }}>Processing</span>
            {[0, 1, 2].map(i => (
              <div key={i} style={{ width: 5, height: 5, borderRadius: '50%', background: '#B99652', animation: `dot-bounce 1.4s ${i * 0.16}s infinite` }} />
            ))}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* ── Suggested actions (shown early) ── */}
      {!isLoading && (
        <div style={{ padding: '8px 14px', display: 'flex', flexWrap: 'wrap', gap: 6, borderTop: '1px solid #eef0f6', background: '#fbfbfe' }}>
          {contextualSuggestions(currentReview, messages.length).map(s => (
            <button key={s} onClick={() => sendMessage(s)}
              style={{ padding: '6px 11px', fontSize: 12, border: '1px solid #dcd8fb', background: '#fff', borderRadius: 999, cursor: 'pointer', color: '#4c3fd1', fontWeight: 500, boxShadow: '0 1px 2px rgba(16,24,40,.04)', transition: 'background 0.15s' }}
              onMouseOver={e => e.target.style.background = '#efedfd'}
              onMouseOut={e => e.target.style.background = '#fff'}
            >{s}</button>
          ))}
        </div>
      )}

      {/* ── Composer ── */}
      <div style={{ background: '#fff', borderTop: '1px solid #e2e8f0', padding: '10px 14px', flexShrink: 0 }}>

        {/* Phase 1 — Pending attachment cards */}
        {pendingFiles.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
            {pendingFiles.map((file, i) => (
              <PendingAttachmentCard key={i} file={file} onRemove={() => removePendingFile(file)} />
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          {/* Attach button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            title="Attach Excel / CSV"
            disabled={isLoading}
            style={{
              padding: '8px 10px', border: '1px solid #e2e8f0', borderRadius: 6,
              background: isLoading ? '#f1f5f9' : '#f8fafc', cursor: isLoading ? 'not-allowed' : 'pointer',
              flexShrink: 0, transition: 'background 0.15s', display: 'flex', alignItems: 'center',
            }}
            onMouseOver={e => { if (!isLoading) e.currentTarget.style.background = '#eef2ff'; }}
            onMouseOut={e => { e.currentTarget.style.background = isLoading ? '#f1f5f9' : '#f8fafc'; }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isLoading ? '#94a3b8' : '#1e1b4b'} strokeWidth="2" strokeLinecap="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
          </button>
          <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".xlsx,.xls,.csv" multiple onChange={handleFileSelect} />

          {/* Text input */}
          <textarea
            ref={textareaRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe what you want to do..."
            rows={1}
            disabled={isLoading}
            style={{
              flex: 1, padding: '8px 10px', border: '1px solid #e2e8f0', borderRadius: 6,
              fontSize: 13, resize: 'none', outline: 'none', fontFamily: 'inherit',
              minHeight: 36, maxHeight: 100, overflowY: 'auto', lineHeight: '1.5',
              background: isLoading ? '#f8fafc' : '#fff',
            }}
          />

          {/* Send button */}
          <button
            onClick={() => sendMessage()}
            disabled={!canSend}
            style={{
              padding: '8px 16px',
              background: canSend ? 'linear-gradient(180deg, #7569f0, #5d50e2)' : '#e2e8f0',
              color: canSend ? '#fff' : '#94a3b8',
              border: 'none', borderRadius: 6,
              cursor: canSend ? 'pointer' : 'not-allowed',
              fontSize: 13, fontWeight: 600, flexShrink: 0,
              transition: 'background 0.15s',
            }}
            onMouseOver={e => { if (canSend) e.currentTarget.style.background = 'linear-gradient(180deg, #6b5fec, #4c3fd1)'; }}
            onMouseOut={e => { e.currentTarget.style.background = canSend ? 'linear-gradient(180deg, #7569f0, #5d50e2)' : '#e2e8f0'; }}
          >
            Send
          </button>
        </div>
      </div>

      <style>{`
        @keyframes dot-bounce { 0%, 80%, 100% { transform: translateY(0); } 40% { transform: translateY(-5px); } }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes stage-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
}

// ─── Phase 1: Pending Attachment Card ─────────────────────────────────────
function PendingAttachmentCard({ file, onRemove }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      background: '#f8fafc', border: '1px solid #e2e8f0',
      borderRadius: 8, padding: '8px 10px',
      animation: 'stage-in 0.2s ease',
    }}>
      {fileIcon()}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {file.name}
        </div>
        <div style={{ fontSize: 11, color: '#64748b', marginTop: 1 }}>
          {formatBytes(file.size)} · Ready to send
        </div>
      </div>
      <button onClick={onRemove} title="Remove" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 2, borderRadius: 4, lineHeight: 1 }}
        onMouseOver={e => e.currentTarget.style.color = '#dc2626'}
        onMouseOut={e => e.currentTarget.style.color = '#94a3b8'}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    </div>
  );
}

// ─── Phase 2: Processing Stages ───────────────────────────────────────────
function ProcessingStages({ tools }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', animation: 'stage-in 0.2s ease' }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
        Processing
      </div>
      {tools.map((tool, i) => (
        <div key={i} style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '5px 0',
          borderBottom: i < tools.length - 1 ? '1px solid #f8fafc' : 'none',
          animation: 'stage-in 0.2s ease',
          animationDelay: `${i * 0.05}s`,
          animationFillMode: 'both',
          opacity: tool.status === 'done' ? 0.6 : 1,
        }}>
          <div style={{ width: 20, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {tool.status === 'done' ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            ) : tool.status === 'error' ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2.5" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#B99652" strokeWidth="2.5" strokeLinecap="round" style={{ animation: 'spin 1s linear infinite' }}>
                <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
              </svg>
            )}
          </div>
          <div style={{ flex: 1 }}>
            <span style={{ fontSize: 12, color: tool.status === 'error' ? '#dc2626' : '#1e293b', fontWeight: tool.status === 'running' ? 500 : 400 }}>
              {tool.label}
            </span>
            {tool.status === 'error' && tool.error && (
              <div style={{ fontSize: 11, color: '#dc2626', marginTop: 2 }}>{tool.error}</div>
            )}
          </div>
          <span style={{ fontSize: 10, color: tool.status === 'done' ? '#10b981' : tool.status === 'error' ? '#dc2626' : '#B99652', fontWeight: 500, flexShrink: 0 }}>
            {tool.status === 'done' ? 'Done' : tool.status === 'error' ? 'Failed' : 'Running'}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Message Bubble ────────────────────────────────────────────────────────
function MessageBubble({ msg, onSendPrompt }) {
  const isUser = msg.role === 'user';
  const isSystem = msg.role === 'system';

  if (msg.type === 'tool_result') {
    return <ToolResultCard tool={msg.tool} result={msg.result} onSendPrompt={onSendPrompt} />;
  }

  if (msg.type === 'uploading' || msg.type === 'info') {
    return (
      <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
        <div style={{ padding: '7px 12px', borderRadius: 8, background: '#f0fdf4', border: '1px solid #bbf7d0', fontSize: 12, color: '#065f46' }}>
          {msg.text}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', justifyContent: isUser ? 'flex-end' : 'flex-start' }}>
      <div style={{
        maxWidth: '85%',
        padding: '9px 13px',
        borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
        boxShadow: isUser ? '0 8px 18px -10px rgba(101,88,232,.8)' : '0 1px 2px rgba(16,24,40,.05)',
        background: isUser ? 'linear-gradient(180deg, #7068ee, #5a4de0)' : isSystem ? (msg.type === 'error' ? '#fee2e2' : '#f0fdf4') : '#fff',
        color: isUser ? '#fff' : isSystem ? (msg.type === 'error' ? '#dc2626' : '#166534') : '#1e293b',
        border: !isUser ? '1px solid #e2e8f0' : 'none',
        fontSize: 13, lineHeight: '1.6', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
      }}>
        {/* Attachment preview in user bubble */}
        {isUser && msg.attachments?.length > 0 && (
          <div style={{ marginBottom: msg.text ? 8 : 0 }}>
            {msg.attachments.map((f, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 6, padding: '5px 8px', marginBottom: i < msg.attachments.length - 1 ? 4 : 0 }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#B99652" strokeWidth="2"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>
                <span style={{ fontSize: 11, color: '#e2e8f0' }}>{f.name} · {formatBytes(f.size)}</span>
              </div>
            ))}
          </div>
        )}
        {msg.text}
      </div>
    </div>
  );
}

function getStoredToken() {
  try {
    const s = JSON.parse(localStorage.getItem('soa_session') || sessionStorage.getItem('soa_session') || '{}');
    if (s?.token) return s.token;
  } catch {}
  return localStorage.getItem('token') || sessionStorage.getItem('token') || '';
}

function ExecutionPlanCard({ data, onSendPrompt, authToken }) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'approving' | 'approved'

  const handleApprove = async () => {
    setStatus('approving');
    try {
      const activeToken = authToken || getStoredToken();
      const res = await fetch(`${BASE_URL}/api/agent/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {})
        },
        body: JSON.stringify({
          sessionId: data.sessionId,
          proposalId: data.proposalId,
          planHash: data.planHash,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setStatus('approved');
        onSendPrompt && onSendPrompt('The execution plan has been administratively approved. Please execute the import.');
      } else {
        setStatus('idle');
        alert(`Approval failed: ${json.error?.message || 'Could not approve plan'}`);
      }
    } catch (err) {
      setStatus('idle');
      alert(`Approval request error: ${err.message}`);
    }
  };

  return (
    <div style={{ background: '#fff', border: '1px solid #c7d2fe', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <span style={{ fontWeight: 600, color: '#26334a', fontSize: 13 }}>Execution Plan</span>
        {status === 'approved' && (
          <span style={{ background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: 12, fontSize: 11, fontWeight: 600 }}>
            ✓ Approved & Executing
          </span>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
        {[
          ['Total Rows', data.totalRows, '#1e1b4b'],
          ['Will Import', data.willImport, '#065f46'],
          ['Skip Duplicates', data.willSkipDuplicates, '#78350f'],
          ['Skip Invalid', data.willSkipInvalid, '#991b1b'],
        ].map(([label, val, color]) => (
          <div key={label} style={{ padding: '8px', background: '#f8fafc', borderRadius: 6 }}>
            <div style={{ color: '#64748b', fontSize: 10 }}>{label}</div>
            <div style={{ fontWeight: 700, color, fontSize: 20 }}>{val}</div>
          </div>
        ))}
      </div>
      {status === 'approved' ? (
        <button
          disabled
          style={{
            width: '100%', padding: '10px 14px', background: '#10b981', color: '#fff',
            border: 'none', borderRadius: 7, cursor: 'default', fontWeight: 600, fontSize: 13,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          Plan Approved & Executed
        </button>
      ) : (
        <button
          disabled={status === 'approving'}
          onClick={handleApprove}
          style={{
            width: '100%', padding: '10px 14px', background: status === 'approving' ? '#94a3b8' : '#B99652', color: '#fff',
            border: 'none', borderRadius: 7, cursor: status === 'approving' ? 'wait' : 'pointer', fontWeight: 600, fontSize: 13,
            transition: 'background 0.15s',
          }}
          onMouseOver={e => { if (status !== 'approving') e.currentTarget.style.background = '#a38241'; }}
          onMouseOut={e => { if (status !== 'approving') e.currentTarget.style.background = '#B99652'; }}
        >
          {status === 'approving' ? 'Approving & Executing...' : `Approve & Execute Import (${data.willImport} Students)`}
        </button>
      )}
      <div style={{ textAlign: 'center', fontSize: 11, color: '#64748b', marginTop: 6 }}>
        Cryptographically bound proposal v{data.version || 1} {data.planHash ? `(${data.planHash.slice(0, 8)}...)` : ''}
      </div>
    </div>
  );
}

// ─── Tool Result Cards ─────────────────────────────────────────────────────
function ToolResultCard({ tool, result, onSendPrompt }) {
  const { token: authToken } = useAuth() || {};
  if (!result?.ok) {
    return (
      <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 10, padding: '10px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#c2410c', marginBottom: 2, fontSize: 12 }}>{getStageLabel(tool)}</div>
        <div style={{ color: '#78350f' }}>{result?.error || 'Tool failed'}</div>
        {result?.message && <div style={{ color: '#78350f', marginTop: 4, fontSize: 11 }}>{result.message}</div>}
      </div>
    );
  }

  const data = result.data;

  // 1. File Inspection
  if (tool === 'inspect_file' && data?.headers) {
    return (
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontWeight: 600, color: '#26334a', fontSize: 13 }}>File Structure</span>
          <span style={{ background: '#e0e7ff', color: '#3730a3', padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 500 }}>
            {data.rowCount} rows
          </span>
        </div>
        <div style={{ color: '#64748b', fontSize: 11, marginBottom: 6 }}>{data.headers.length} columns detected</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: data.studentNames?.length > 0 ? 10 : 0 }}>
          {data.headers.map((h, i) => (
            <span key={i} style={{ background: '#f1f5f9', color: '#334155', padding: '2px 7px', borderRadius: 4, fontSize: 11 }}>{h}</span>
          ))}
        </div>
        {data.studentNames?.length > 0 && (
          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 8 }}>
            <div style={{ fontWeight: 600, color: '#26334a', fontSize: 11, marginBottom: 6 }}>Students in this file</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px 12px' }}>
              {data.studentNames.slice(0, 10).map((name, i) => (
                <div key={i} style={{ color: '#334155', fontSize: 11 }}>{i + 1}. {name}</div>
              ))}
            </div>
            {data.studentNames.length > 10 && (
              <div style={{ color: '#94a3b8', fontSize: 10, marginTop: 4 }}>+ {data.studentNames.length - 10} more</div>
            )}
          </div>
        )}
      </div>
    );
  }

  // 2. Column Mapping — Phase 3: Concise numbered list
  if (tool === 'suggest_mappings' && data?.mappings) {
    return <MappingResultCard data={data} onSendPrompt={onSendPrompt} />;
  }

  // 2b. Mapping Corrections result
  if (tool === 'update_mapping_decision' && data?.changes) {
    return <MappingCorrectionCard data={data} onSendPrompt={onSendPrompt} />;
  }

  // 2c. Undo result
  if (tool === 'undo_mapping' && data?.currentMappings) {
    return (
      <div style={{ background: '#fefce8', border: '1px solid #fde68a', borderRadius: 10, padding: '10px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#78350f', marginBottom: 4 }}>Mapping Reverted</div>
        <div style={{ color: '#78350f', fontSize: 12 }}>{data.message || 'Previous mapping state restored.'}</div>
        <div style={{ color: '#92400e', fontSize: 11, marginTop: 4 }}>{data.currentMappings.length} active mappings.</div>
      </div>
    );
  }

  // 2d. Auto-map remaining result
  if (tool === 'auto_map_remaining' && data?.newlyMapped) {
    return (
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#26334a', marginBottom: 6, fontSize: 13 }}>Remaining Columns Auto-Mapped</div>
        {data.mappedCount > 0 ? (
          <div style={{ display: 'grid', gap: 4, marginBottom: 8 }}>
            {data.newlyMapped.map((m, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0', borderBottom: '1px solid #f8fafc' }}>
                <span style={{ color: '#334155', flex: 1 }}>{m.sourceColumn}</span>
                <span style={{ color: '#94a3b8' }}>→</span>
                <span style={{ color: '#065f46', fontWeight: 600, flex: 1 }}>{m.targetField}</span>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ color: '#64748b', fontSize: 11, marginBottom: 6 }}>No additional columns could be matched automatically.</div>
        )}
        {data.remainingCount > 0 && (
          <div style={{ color: '#dc2626', fontSize: 11, marginTop: 4 }}>
            {data.remainingCount} column(s) still unmapped: {(data.stillUnresolved || []).join(', ')}.
          </div>
        )}
      </div>
    );
  }

  // 2e. Selective map result
  if (tool === 'selective_map' && data?.modifiedColumns) {
    return (
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#26334a', marginBottom: 6, fontSize: 13 }}>Selective Mappings Applied</div>
        <div style={{ display: 'grid', gap: 4 }}>
          {data.modifiedColumns.map((c, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0' }}>
              <span style={{ color: '#64748b', width: 65 }}>Col {c.columnIndex}:</span>
              <span style={{ color: '#334155', flex: 1 }}>{c.sourceColumn}</span>
              <span style={{ color: '#94a3b8' }}>→</span>
              <span style={{ color: '#065f46', fontWeight: 600, flex: 1 }}>{c.targetField}</span>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 10, color: '#64748b', marginTop: 6 }}>All other column mappings remain unchanged.</div>
      </div>
    );
  }

  // 2f. Skip remaining columns result
  if (tool === 'skip_remaining_columns' && data?.skippedCount != null) {
    return (
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#26334a', marginBottom: 4 }}>Columns Skipped</div>
        <div style={{ color: '#475569' }}>
          Marked {data.skippedCount} column(s) as unmapped / skipped.
        </div>
      </div>
    );
  }

  // 2g. Attention / Unmapped list
  if (tool === 'get_unmapped_columns' && data?.attentionList) {
    const list = data.attentionList;
    return (
      <div style={{ background: '#fff', border: '1px solid #fed7aa', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#c2410c', marginBottom: 8, fontSize: 13 }}>
          Columns Needing Attention ({list.length})
        </div>
        {list.length === 0 ? (
          <div style={{ color: '#065f46' }}>All columns are properly mapped.</div>
        ) : (
          <div style={{ display: 'grid', gap: 4 }}>
            {list.map((c, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 6px', background: '#fffaf0', borderRadius: 4 }}>
                <span style={{ fontWeight: 600, width: 22, color: '#c2410c' }}>{c.index}.</span>
                <span style={{ flex: 1, color: '#1e293b' }}>{c.sourceColumn}</span>
                <span style={{ color: '#9a3412', fontSize: 11, background: '#ffedd5', padding: '1px 6px', borderRadius: 4 }}>
                  {c.status}
                </span>
                <button
                  onClick={() => onSendPrompt && onSendPrompt(`map column ${c.index} automatically`)}
                  style={{ background: 'none', border: '1px solid #fdba74', borderRadius: 4, color: '#c2410c', fontSize: 10, cursor: 'pointer', padding: '1px 6px' }}
                >
                  Map
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 2h. Create Custom Field result
  if (tool === 'create_custom_field' && data?.fieldKey) {
    return (
      <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#5b21b6', marginBottom: 4, fontSize: 13 }}>Custom Field Created in LMS</div>
        <div style={{ color: '#4c1d95', marginBottom: 4 }}>{data.message}</div>
        <div style={{ display: 'flex', gap: 8, fontSize: 11, color: '#6d28d9', marginTop: 4 }}>
          <span>Key: <code>{data.fieldKey}</code></span>
          <span>·</span>
          <span>Type: <code>{data.dataType}</code></span>
          <span>·</span>
          <span>Target: <code>{data.targetField}</code></span>
        </div>
      </div>
    );
  }

  // 2i. Resolve all unmapped result ("Sab kar do")
  if (tool === 'resolve_all_unmapped' && data?.totalResolved != null) {
    const { mappedExisting = [], createdNew = [] } = data;
    return (
      <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#065f46', marginBottom: 6, fontSize: 13 }}>
          All {data.totalResolved} Columns Resolved Autonomously
        </div>
        {mappedExisting.length > 0 && (
          <div style={{ marginBottom: 6 }}>
            <div style={{ fontWeight: 600, color: '#166534', fontSize: 11, marginBottom: 2 }}>Mapped to Existing Fields:</div>
            {mappedExisting.map((m, i) => (
              <div key={i} style={{ color: '#166534', padding: '1px 0', fontSize: 11 }}>
                - {m.sourceColumn} → <strong>{m.targetField}</strong>
              </div>
            ))}
          </div>
        )}
        {createdNew.length > 0 && (
          <div>
            <div style={{ fontWeight: 600, color: '#166534', fontSize: 11, marginBottom: 2 }}>Created New Persistent Fields:</div>
            {createdNew.map((m, i) => (
              <div key={i} style={{ color: '#166534', padding: '1px 0', fontSize: 11 }}>
                - {m.sourceColumn} → <strong>{m.targetField}</strong> ({m.dataType})
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 2j. Batch create custom fields
  if (tool === 'batch_create_custom_fields' && data?.created != null) {
    if (data.count === 0) {
      return (
        <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
          <div style={{ fontWeight: 600, color: '#c2410c', marginBottom: 4, fontSize: 13 }}>Custom Field Creation Failed</div>
          <div style={{ color: '#78350f', fontSize: 11 }}>No columns were found in the batch request. Please specify column names explicitly.</div>
        </div>
      );
    }
    return (
      <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#5b21b6', marginBottom: 6, fontSize: 13 }}>
          Created {data.count} Persistent Custom Field(s)
        </div>
        <div style={{ display: 'grid', gap: 4 }}>
          {data.created.map((c, i) => (
            <div key={i} style={{ color: '#4c1d95', fontSize: 11 }}>
              - {c.sourceColumn} → <code>{c.targetField}</code>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 3. Validation
  if (tool === 'validate_records' && data?.valid != null) {
    return (
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#26334a', marginBottom: 8, fontSize: 13 }}>Validation Results</div>
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ color: '#065f46' }}>Valid: <strong>{data.valid}</strong></div>
          <div style={{ color: data.invalid > 0 ? '#dc2626' : '#64748b' }}>Invalid: <strong>{data.invalid}</strong></div>
        </div>
        {data.issues?.length > 0 && (
          <div style={{ marginTop: 6, padding: '6px 8px', background: '#fff7ed', borderRadius: 6, color: '#c2410c', fontSize: 11 }}>
            {data.issues.slice(0, 2).map((iss, i) => (
              <div key={i}>Row {iss.rowNumber}: {(iss.errors || []).slice(0, 2).join(', ')}</div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 4. Duplicates
  if (tool === 'detect_duplicates' && data?.total != null) {
    return (
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#26334a', marginBottom: 8, fontSize: 13 }}>Duplicate Check</div>
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ color: '#065f46' }}>Unique: <strong>{data.total - (data.duplicates || 0)}</strong></div>
          <div style={{ color: data.duplicates > 0 ? '#dc2626' : '#64748b' }}>Already in LMS: <strong>{data.duplicates || 0}</strong></div>
        </div>
      </div>
    );
  }

  // 5. Classrooms
  if (tool === 'list_classrooms' && data?.classrooms) {
    return (
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontWeight: 600, color: '#26334a', fontSize: 13 }}>Classrooms</span>
          <span style={{ background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 500 }}>{data.classrooms.length} total</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {data.classrooms.map((c, i) => (
            <span key={i} style={{ background: '#eef2ff', color: '#3730a3', border: '1px solid #c7d2fe', padding: '3px 8px', borderRadius: 4, fontSize: 11, fontWeight: 500 }}>{c.name}</span>
          ))}
        </div>
        {data.classrooms.length === 0 && <div style={{ color: '#94a3b8', fontSize: 12 }}>No classrooms found. Create one first.</div>}
      </div>
    );
  }

  // 6. Schema
  if (tool === 'get_schema' && data?.standardFields) {
    return (
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
        <div style={{ fontWeight: 600, color: '#26334a', marginBottom: 8, fontSize: 13 }}>Supported Student Fields</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {data.standardFields.map((f, i) => (
            <span key={i} style={{
              background: f.required ? '#fef3c7' : '#f1f5f9',
              color: f.required ? '#92400e' : '#334155',
              border: f.required ? '1px solid #fde68a' : '1px solid #e2e8f0',
              padding: '2px 7px', borderRadius: 4, fontSize: 11,
            }}>
              {f.label || f.key}{f.required ? ' *' : ''}
            </span>
          ))}
        </div>
        <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 6 }}>* required fields</div>
      </div>
    );
  }

  // 7. Execution plan
  if (tool === 'create_execution_plan' && data?.totalRows != null) {
    return <ExecutionPlanCard data={data} onSendPrompt={onSendPrompt} authToken={authToken} />;
  }

  // 8. Import complete
  if (tool === 'execute_import' && data?.created != null) {
    const allDuplicates = data.created === 0 && data.skipped > 0 && !data.failed;
    return (
      <div style={{
        background: allDuplicates ? '#f8fafc' : '#f0fdf4',
        border: `1px solid ${allDuplicates ? '#cbd5e1' : '#bbf7d0'}`,
        borderRadius: 10, padding: '14px 16px', fontSize: 12
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div style={{ fontWeight: 600, color: allDuplicates ? '#334155' : '#065f46', fontSize: 13 }}>
            {allDuplicates ? '✓ All Records Already in Database' : '🎉 Import Complete'}
          </div>
          <span style={{
            fontSize: 11, fontWeight: 600,
            color: allDuplicates ? '#475569' : '#059669',
            background: allDuplicates ? '#e2e8f0' : '#dcfce7',
            padding: '2px 8px', borderRadius: 12
          }}>
            {allDuplicates ? 'Already Up-to-Date' : 'Successfully Created'}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 10 }}>
          {[['Created', data.created, '#065f46'], ['Skipped', data.skipped, '#78350f'], ['Failed', data.failed, '#991b1b']].map(([label, val, color]) => (
            <div key={label} style={{ padding: '8px', background: '#fff', borderRadius: 6, textAlign: 'center', border: '1px solid #f1f5f9' }}>
              <div style={{ color: '#64748b', fontSize: 10 }}>{label}</div>
              <div style={{ fontWeight: 700, color, fontSize: 20 }}>{val}</div>
            </div>
          ))}
        </div>

        {allDuplicates ? (
          <div style={{ padding: '8px 10px', background: '#e0f2fe', borderRadius: 6, color: '#0369a1', fontSize: 11, lineHeight: 1.5 }}>
            <strong>All {data.skipped} students in this file are already safely saved in the LMS database!</strong><br />
            Our duplicate-prevention guardrail automatically protected your database from duplicate accounts. All students are active and available in their classrooms.
          </div>
        ) : data.created > 0 ? (
          <div style={{ padding: '8px 10px', background: '#dcfce7', borderRadius: 6, color: '#15803d', fontSize: 11, lineHeight: 1.5 }}>
            <strong>All {data.created} students have been successfully onboarded!</strong> Accounts and classroom assignments are ready.
          </div>
        ) : null}
      </div>
    );
  }

  // Fallback
  return (
    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 14px', fontSize: 12 }}>
      <div style={{ fontWeight: 600, color: '#26334a', marginBottom: 4, fontSize: 12 }}>{getStageLabel(tool)}</div>
      <pre style={{ margin: 0, fontSize: 11, color: '#475569', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
        {JSON.stringify(data, null, 2).slice(0, 400)}
      </pre>
    </div>
  );
}

// ─── Phase 3: Mapping Result Card (numbered, with statuses) ───────────────
function MappingResultCard({ data, onSendPrompt }) {
  const [expanded, setExpanded] = useState(false);
  const mappings = data.mappings || [];
  const unresolved = data.unresolvedColumns || [];
  const mapped = mappings.filter(m => m.targetField && m.targetField !== 'skip');
  const skipped = mappings.filter(m => m.targetField === 'skip');
  const allColumns = [
    ...mapped.map(m => ({ ...m, _status: m.confidence >= 0.9 ? 'mapped' : m.confidence >= 0.6 ? 'ambiguous' : 'mapped' })),
    ...skipped.map(m => ({ ...m, _status: 'unmapped' })),
    ...unresolved.map(c => ({
      sourceColumn: typeof c === 'string' ? c : (c?.sourceColumn || String(c)),
      targetField: null,
      confidence: 0,
      _status: 'unmapped',
    })),
  ];

  const displayColumns = expanded ? allColumns : allColumns.slice(0, 8);
  const hasMore = allColumns.length > 8;

  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
      {/* Summary header */}
      <div style={{ marginBottom: 10 }}>
        <div style={{ fontWeight: 600, color: '#26334a', fontSize: 13, marginBottom: 6 }}>Column Mapping Analysis</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <SummaryPill count={mapped.length} label="mapped" color="#065f46" bg="#d1fae5" border="#6ee7b7" />
          {unresolved.length > 0 && <SummaryPill count={unresolved.length} label="unmapped" color="#991b1b" bg="#fee2e2" border="#fca5a5" />}
          {skipped.length > 0 && <SummaryPill count={skipped.length} label="skipped" color="#78350f" bg="#fef3c7" border="#fcd34d" />}
        </div>
      </div>

      {/* Column list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {displayColumns.map((col, i) => {
          const colors = STATUS_COLORS[col._status] || STATUS_COLORS.mapped;
          return (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '5px 6px', borderRadius: 5,
              background: i % 2 === 0 ? '#f8fafc' : '#fff',
            }}>
              <span style={{ width: 20, fontSize: 11, color: '#94a3b8', flexShrink: 0, textAlign: 'right' }}>{i + 1}.</span>
              <span style={{ flex: 1, color: '#334155', fontWeight: 400, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {col.sourceColumn}
              </span>
              <span style={{ color: '#94a3b8', flexShrink: 0 }}>→</span>
              <span style={{ flex: 1, color: col.targetField ? '#1e1b4b' : '#94a3b8', fontWeight: col.targetField ? 500 : 400, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {col.targetField || 'No match found'}
              </span>
              <span style={{
                padding: '1px 6px', borderRadius: 10, fontSize: 10, fontWeight: 500, flexShrink: 0,
                background: colors.bg, color: colors.color, border: `1px solid ${colors.border}`,
              }}>
                {col._status === 'ambiguous' ? 'Low confidence' : col._status.charAt(0).toUpperCase() + col._status.slice(1)}
              </span>
            </div>
          );
        })}
      </div>

      {hasMore && (
        <button onClick={() => setExpanded(e => !e)} style={{
          marginTop: 8, background: 'none', border: 'none', cursor: 'pointer',
          color: '#3730a3', fontSize: 11, fontWeight: 500, padding: '2px 0',
        }}>
          {expanded ? 'Show fewer columns' : `View all ${allColumns.length} columns`}
        </button>
      )}

      {/* Quick correction hint & 1-click actions */}
      {unresolved.length > 0 && (
        <div style={{ marginTop: 10, padding: '10px 12px', background: '#fffbeb', border: '1px solid #fef3c7', borderRadius: 8, fontSize: 12, color: '#92400e' }}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>
            {unresolved.length} column(s) need attention: {unresolved.slice(0, 5).map(c => typeof c === 'string' ? c : (c?.sourceColumn || String(c))).join(', ')}{unresolved.length > 5 ? '...' : ''}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            <button
              onClick={() => onSendPrompt && onSendPrompt('Sab kar do')}
              style={{ padding: '4px 10px', background: '#1e1b4b', color: '#fff', border: 'none', borderRadius: 5, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
            >
              Sab kar do (Auto-resolve all)
            </button>
            <button
              onClick={() => onSendPrompt && onSendPrompt('Pehle wale custom fields use karo')}
              style={{ padding: '4px 10px', background: '#fff', color: '#26334a', border: '1px solid #cbd5e1', borderRadius: 5, fontSize: 11, fontWeight: 500, cursor: 'pointer' }}
            >
              Use previous custom fields
            </button>
            <button
              onClick={() => onSendPrompt && onSendPrompt('Baaki ignore kar do')}
              style={{ padding: '4px 10px', background: '#fff', color: '#64748b', border: '1px solid #e2e8f0', borderRadius: 5, fontSize: 11, fontWeight: 500, cursor: 'pointer' }}
            >
              Ignore unmapped
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryPill({ count, label, color, bg, border }) {
  return (
    <span style={{ background: bg, color, border: `1px solid ${border}`, padding: '2px 8px', borderRadius: 10, fontSize: 11, fontWeight: 500 }}>
      {count} {label}
    </span>
  );
}

// ─── Mapping Correction Result Card ───────────────────────────────────────
function MappingCorrectionCard({ data, onSendPrompt }) {
  const changes = data.changes || [];
  const mapped = changes.filter(c => c.status === 'mapped');
  const removed = changes.filter(c => c.status === 'removed');
  const proposed = changes.filter(c => c.status === 'custom_field_proposed');
  const notFound = changes.filter(c => c.status === 'not_found');
  const remaining = (data.unresolvedColumns || []).length;

  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
      <div style={{ fontWeight: 600, color: '#26334a', marginBottom: 8, fontSize: 13 }}>Mapping Updated</div>

      {mapped.map((c, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', fontSize: 12, color: '#065f46' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          <span>{c.sourceColumn}</span>
          <span style={{ color: '#94a3b8' }}>→</span>
          <strong>{c.targetField}</strong>
        </div>
      ))}
      {removed.map((c, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', fontSize: 12, color: '#78350f' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          <span>Removed mapping for {c.sourceColumn}</span>
        </div>
      ))}
      {proposed.map((c, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', fontSize: 12, color: '#4c1d95' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
          <span>Custom field proposed for {c.sourceColumn}</span>
        </div>
      ))}
      {notFound.map((c, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', fontSize: 12, color: '#991b1b' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span>Column {c.columnIndex || c.sourceColumn} not found</span>
        </div>
      ))}

      {remaining > 0 && (
        <div style={{ marginTop: 8, fontSize: 11, color: '#64748b' }}>
          {remaining} column(s) still unmapped.{' '}
          <button onClick={() => onSendPrompt && onSendPrompt('show only unmapped columns')}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#3730a3', fontSize: 11, fontWeight: 500, padding: 0 }}>
            Show unmapped
          </button>
        </div>
      )}

      <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8' }}>
        <button onClick={() => onSendPrompt && onSendPrompt('undo last mapping change')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: 11, padding: 0 }}>
          Undo this change
        </button>
      </div>
    </div>
  );
}

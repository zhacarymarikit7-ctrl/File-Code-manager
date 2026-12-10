import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileText,
  Play,
  Save,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import { apiFetch, parseApiJson } from '../lib/api';
import { formatBytes } from '../lib/validation';
import { tokenizeCodeLine } from '../utils/syntaxHighlight';
import type { AiCodeAction } from '../lib/gemini';
import type { WorkspaceFile } from '../types/workspace';

interface CodeStudioViewProps {
  files: WorkspaceFile[];
  activeFile: WorkspaceFile | null;
  onSelectFile: (file: WorkspaceFile) => void;
  onFileSaved: () => Promise<void>;
  onCreateNewFile: () => void;
}

interface ParsedBlock {
  type: 'text' | 'code';
  content: string;
  lang?: string;
}

function parseAiMarkdownBlocks(raw: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIdx) {
      const text = raw.slice(lastIdx, match.index).trim();
      if (text) blocks.push({ type: 'text', content: text });
    }
    blocks.push({
      type: 'code',
      lang: match[1] || 'plaintext',
      content: match[2].trimEnd(),
    });
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < raw.length) {
    const rest = raw.slice(lastIdx).trim();
    if (rest) blocks.push({ type: 'text', content: rest });
  }
  return blocks;
}

function parseDocxHtmlNodes(html: string): Array<{ tag: string; text: string }> {
  if (typeof DOMParser === 'undefined') {
    return [{ tag: 'p', text: html.replace(/<[^>]+>/g, ' ') }];
  }
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const nodes: Array<{ tag: string; text: string }> = [];
  doc.body.querySelectorAll('h1, h2, h3, p, li').forEach((el) => {
    const text = el.textContent?.trim();
    if (text) {
      nodes.push({ tag: el.tagName.toLowerCase(), text });
    }
  });
  if (nodes.length === 0 && doc.body.textContent?.trim()) {
    nodes.push({ tag: 'p', text: doc.body.textContent.trim() });
  }
  return nodes;
}

export const CodeStudioView: React.FC<CodeStudioViewProps> = ({
  files,
  activeFile,
  onSelectFile,
  onFileSaved,
  onCreateNewFile,
}) => {
  const selected = activeFile ?? files[0] ?? null;

  const [codeContent, setCodeContent] = useState('');
  const [docxNodes, setDocxNodes] = useState<Array<{ tag: string; text: string }>>([]);
  const [mediaBlobUrl, setMediaBlobUrl] = useState<string | null>(null);
  const [loadingContent, setLoadingContent] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [showAiPanel, setShowAiPanel] = useState(true);
  const [imageZoom, setImageZoom] = useState(100);

  // AI Panel State
  const [aiAction, setAiAction] = useState<AiCodeAction>('explain');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  useEffect(() => {
    let revokedUrl: string | null = null;
    const load = async () => {
      if (!selected) return;
      setLoadingContent(true);
      setLoadError(null);
      setSaveMessage(null);
      setMediaBlobUrl(null);
      setDocxNodes([]);

      try {
        if (selected.fileType === 'code' || selected.fileType === 'web') {
          const res = await apiFetch(
            `/api/files/${selected.id}/content?format=text`,
          );
          const data = await parseApiJson<{ content: string }>(res);
          setCodeContent(data.content);
        } else if (selected.fileType === 'docx') {
          const res = await apiFetch(
            `/api/files/${selected.id}/content?format=docx-html`,
          );
          const data = await parseApiJson<{ html: string }>(res);
          setDocxNodes(parseDocxHtmlNodes(data.html));
        } else {
          const res = await apiFetch(`/api/files/${selected.id}/content`);
          if (!res.ok) throw new Error('Failed to load decrypted file preview.');
          const blob = await res.blob();
          revokedUrl = URL.createObjectURL(blob);
          setMediaBlobUrl(revokedUrl);
        }
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : 'Unable to load file content.',
        );
      } finally {
        setLoadingContent(false);
      }
    };

    load();
    return () => {
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [selected?.id, selected?.fileType]);

  const highlightedLines = useMemo(() => {
    if (!selected || (selected.fileType !== 'code' && selected.fileType !== 'web')) {
      return [];
    }
    return codeContent.split('\n').map((line) =>
      tokenizeCodeLine(line, selected.language),
    );
  }, [codeContent, selected?.language, selected?.fileType]);

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await apiFetch(`/api/files/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ content: codeContent }),
      });
      await parseApiJson(res);
      await onFileSaved();
      setSaveMessage('Saved & encrypted');
      setTimeout(() => setSaveMessage(null), 2500);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to save file.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async () => {
    if (!selected) return;
    const res = await apiFetch(`/api/files/${selected.id}/content?download=1`);
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selected.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleRunAi = async (actionOverride?: AiCodeAction) => {
    if (!selected) return;
    const chosenAction = actionOverride ?? aiAction;
    setAiAction(chosenAction);
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiFetch('/api/ai/analyze', {
        method: 'POST',
        body: JSON.stringify({
          action: chosenAction,
          code: codeContent || `File: ${selected.fileName} (${selected.fileType})`,
          language: selected.language,
          fileName: selected.fileName,
          prompt: aiPrompt,
          fileId: selected.id,
        }),
      });
      const data = await parseApiJson<{ analysis: string }>(res);
      setAiResponse(data.analysis);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'AI assistant request failed.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const aiBlocks = useMemo(
    () => (aiResponse ? parseAiMarkdownBlocks(aiResponse) : []),
    [aiResponse],
  );

  if (!selected) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] p-12 text-center">
        <Code2 className="mx-auto w-10 h-10 text-[#F5C451]" aria-hidden="true" />
        <h2 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-[#E6EDF3]">
          No File Selected
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#8B949E]">
          Create a new code or web file to start writing and analyzing with AI.
        </p>
        <button
          type="button"
          onClick={onCreateNewFile}
          className="mt-4 rounded-xl px-4 py-2 text-xs font-semibold hover:brightness-105"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          Create New File
        </button>
      </div>
    );
  }

  const isTextEditable =
    selected.fileType === 'code' || selected.fileType === 'web';

  return (
    <div className="space-y-5">
      {/* Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black px-5 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <label htmlFor="studio-file-select" className="sr-only">
            Select active file
          </label>
          <select
            id="studio-file-select"
            value={selected.id}
            onChange={(e) => {
              const found = files.find((f) => f.id === Number(e.target.value));
              if (found) onSelectFile(found);
            }}
            className="max-w-[340px] rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-1.5 font-mono text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]"
          >
            {files.map((f) => (
              <option key={f.id} value={f.id}>
                {f.fileName}
              </option>
            ))}
          </select>
          <span className="hidden sm:inline font-mono text-xs text-slate-500 dark:text-[#8B949E] tabular-nums">
            {selected.language.toUpperCase()} · {formatBytes(selected.fileSize)}
          </span>
          {saveMessage && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              {saveMessage}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selected.fileType === 'web' && (
            <button
              type="button"
              onClick={() => setShowLivePreview((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
              {showLivePreview ? 'Hide Preview' : 'Live Preview'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowAiPanel((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
            {showAiPanel ? 'Hide AI Studio' : 'AI Code Analyzer'}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download
          </button>

          {isTextEditable && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold hover:brightness-105 transition-all whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          )}
        </div>
      </div>

      {loadError && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400">
          {loadError}
        </div>
      )}

      {/* Main Split-Screen Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Editor / Document Viewer Pane */}
        <div
          className={`${
            showAiPanel ? 'xl:col-span-8' : 'xl:col-span-12'
          } grid grid-cols-1 ${
            selected.fileType === 'web' && showLivePreview
              ? 'lg:grid-cols-2'
              : 'lg:grid-cols-1'
          } gap-5 items-stretch`}
        >
          {/* Left: Code Editor or Built-in File Viewer */}
          <div className="rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#0D1117] hc:bg-black overflow-hidden flex flex-col min-h-[560px]">
            {loadingContent ? (
              <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500 dark:text-[#8B949E]">
                Decrypting file contents...
              </div>
            ) : isTextEditable ? (
              <div className="flex-1 flex flex-col">
                <div className="flex h-11 items-center justify-between border-b border-slate-200 dark:border-[#2A313C] hc:border-white bg-slate-50 dark:bg-[#161B22] hc:bg-black px-4 text-xs font-medium text-slate-600 dark:text-[#8B949E]">
                  <span>Interactive Code Editor ({selected.language})</span>
                  <span className="font-mono tabular-nums">
                    {codeContent.split('\n').length} lines
                  </span>
                </div>
                <div className="relative flex-1 flex overflow-auto bg-[#0D1117] text-[#E6EDF3]">
                  {/* Line Numbers */}
                  <div
                    aria-hidden="true"
                    className="select-none border-r border-[#2A313C] bg-[#161B22]/60 px-3 py-4 text-right font-mono text-xs leading-6 text-[#8B949E] tabular-nums"
                  >
                    {highlightedLines.map((_, idx) => (
                      <div key={idx}>{idx + 1}</div>
                    ))}
                  </div>

                  {/* Syntax Highlight Layer + Transparent Editable Textarea */}
                  <div className="relative flex-1 min-w-0 overflow-hidden">
                    <pre
                      id="code-highlight-layer"
                      aria-hidden="true"
                      className="pointer-events-none m-0 h-full w-full p-4 font-mono text-[13px] leading-6 whitespace-pre overflow-hidden"
                    >
                      {highlightedLines.map((lineTokens, lineIdx) => (
                        <div key={lineIdx}>
                          {lineTokens.map((tok, tIdx) => {
                            const cls =
                              tok.type === 'keyword'
                                ? 'text-[#F5C451] font-semibold'
                                : tok.type === 'string'
                                  ? 'text-emerald-400'
                                  : tok.type === 'comment'
                                    ? 'text-[#8B949E] italic'
                                    : tok.type === 'number'
                                      ? 'text-orange-300'
                                      : tok.type === 'tag'
                                        ? 'text-teal-300'
                                        : 'text-[#E6EDF3]';
                            return (
                              <span key={tIdx} className={cls}>
                                {tok.text}
                              </span>
                            );
                          })}
                          {'\n'}
                        </div>
                      ))}
                    </pre>
                    <textarea
                      aria-label={`Code editor for ${selected.fileName}`}
                      value={codeContent}
                      onChange={(e) => setCodeContent(e.target.value)}
                      onScroll={(e) => {
                        const pre = document.getElementById('code-highlight-layer');
                        if (pre) {
                          pre.scrollLeft = e.currentTarget.scrollLeft;
                          pre.scrollTop = e.currentTarget.scrollTop;
                        }
                      }}
                      spellCheck={false}
                      wrap="off"
                      className="code-input absolute inset-0 h-full w-full resize-none bg-transparent p-4 font-mono text-[13px] leading-6 text-transparent caret-[#F5C451] focus:outline-none selection:bg-[#F5C451]/25 whitespace-pre overflow-auto"
                    />
                  </div>
                </div>
              </div>
            ) : selected.fileType === 'pdf' ? (
              <div className="flex-1 flex flex-col">
                <div className="flex h-11 items-center justify-between border-b border-slate-200 dark:border-[#2A313C] hc:border-white bg-slate-50 dark:bg-[#161B22] hc:bg-black px-4 text-xs font-medium text-slate-600 dark:text-[#8B949E]">
                  <span>Built-in PDF Viewer</span>
                  <span className="font-mono">AES-256 Decrypted Stream</span>
                </div>
                {mediaBlobUrl ? (
                  <object
                    data={mediaBlobUrl}
                    type="application/pdf"
                    aria-label={`PDF preview of ${selected.fileName}`}
                    className="flex-1 w-full min-h-[500px] bg-[#0D1117]"
                  >
                    <div className="flex h-full min-h-[500px] flex-col items-center justify-center p-8 text-center bg-[#0D1117] text-[#E6EDF3]">
                      <FileText className="w-10 h-10 text-[#F5C451] mb-3" aria-hidden="true" />
                      <p className="font-mono text-sm font-semibold">{selected.fileName}</p>
                      <p className="mt-1 text-xs text-[#8B949E]">
                        Decrypted PDF ready ({formatBytes(selected.fileSize)}). Inline PDF plugin unavailable in this browser view.
                      </p>
                      <button
                        type="button"
                        onClick={handleDownload}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F5C451] px-4 py-2 text-xs font-semibold text-[#0D1117]"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        Download PDF
                      </button>
                    </div>
                  </object>
                ) : (
                  <div className="p-8 text-sm text-slate-500 dark:text-[#8B949E]">
                    Unable to render PDF inline. Click Download to view locally.
                  </div>
                )}
              </div>
            ) : selected.fileType === 'docx' ? (
              <div className="flex-1 flex flex-col">
                <div className="flex h-11 items-center justify-between border-b border-slate-200 dark:border-[#2A313C] hc:border-white bg-slate-50 dark:bg-[#161B22] hc:bg-black px-4 text-xs font-medium text-slate-600 dark:text-[#8B949E]">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#F5C451]" aria-hidden="true" />
                    Built-in DOCX Document Viewer
                  </span>
                  <span>Read-only formatted view</span>
                </div>
                <div className="flex-1 p-6 sm:p-8 overflow-y-auto space-y-3 bg-white dark:bg-[#0D1117]">
                  {docxNodes.map((node, i) =>
                    node.tag === 'h1' ? (
                      <h3
                        key={i}
                        className="font-display text-lg font-bold text-slate-900 dark:text-[#E6EDF3] border-b border-slate-100 dark:border-[#2A313C] pb-2"
                      >
                        {node.text}
                      </h3>
                    ) : (
                      <p
                        key={i}
                        className="text-sm leading-relaxed text-slate-700 dark:text-[#8B949E]"
                      >
                        {node.text}
                      </p>
                    ),
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col">
                <div className="flex h-11 items-center justify-between border-b border-slate-200 dark:border-[#2A313C] hc:border-white bg-slate-50 dark:bg-[#161B22] hc:bg-black px-4 text-xs font-medium text-slate-600 dark:text-[#8B949E]">
                  <span className="truncate pr-2 font-mono">
                    Built-in Image Viewer ({selected.fileName})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setImageZoom((z) => Math.max(50, z - 25))}
                      className="rounded-lg border border-slate-200 dark:border-[#2A313C] px-2 py-0.5 hover:border-[#F5C451]/60"
                    >
                      -
                    </button>
                    <span className="font-mono tabular-nums">{imageZoom}%</span>
                    <button
                      type="button"
                      onClick={() => setImageZoom((z) => Math.min(200, z + 25))}
                      className="rounded-lg border border-slate-200 dark:border-[#2A313C] px-2 py-0.5 hover:border-[#F5C451]/60"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="flex-1 flex items-center justify-center bg-slate-100 dark:bg-[#0D1117] p-6 overflow-auto">
                  {mediaBlobUrl ? (
                    <img
                      src={mediaBlobUrl}
                      alt={selected.fileName}
                      referrerPolicy="no-referrer"
                      style={{ width: `${imageZoom}%`, maxWidth: '100%' }}
                      className="rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white object-contain shadow-sm"
                    />
                  ) : (
                    <span className="text-xs text-slate-500 dark:text-[#8B949E]">
                      Loading image...
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Split: Live Web Preview for HTML/CSS/JS */}
          {selected.fileType === 'web' && showLivePreview && (
            <div className="rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black overflow-hidden flex flex-col min-h-[560px]">
              <div className="flex h-11 items-center justify-between border-b border-slate-200 dark:border-[#2A313C] hc:border-white bg-slate-50 dark:bg-[#161B22] hc:bg-black px-4 text-xs font-medium text-slate-600 dark:text-[#8B949E]">
                <span className="inline-flex items-center gap-1.5">
                  <Play className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
                  Live Web Preview
                </span>
                <span>Sandboxed Viewport</span>
              </div>
              <iframe
                title={`Live web preview for ${selected.fileName}`}
                sandbox="allow-scripts"
                srcDoc={
                  selected.language === 'css'
                    ? `<style>${codeContent}</style><div style="padding:16px;font-family:sans-serif">CSS Preview Active</div>`
                    : codeContent
                }
                className="flex-1 w-full bg-white"
              />
            </div>
          )}
        </div>

        {/* Integrated AI Code Generator & Analyzer Side-Panel */}
        {showAiPanel && (
          <aside
            aria-label="AI Code Generator and Analyzer"
            className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black overflow-hidden flex flex-col min-h-[560px]"
          >
            <div className="flex h-11 items-center justify-between border-b border-slate-200 dark:border-[#2A313C] hc:border-white bg-slate-50 dark:bg-[#161B22] hc:bg-black px-5">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#F5C451]" aria-hidden="true" />
                <h3 className="font-display text-xs font-bold text-slate-900 dark:text-[#E6EDF3]">
                  AI Code Generator & Analyzer
                </h3>
              </div>
            </div>

            <div className="flex-1 p-5 flex flex-col min-h-0">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleRunAi('generate')}
                  disabled={aiLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
                  Generate Code
                </button>
                <button
                  type="button"
                  onClick={() => handleRunAi('debug')}
                  disabled={aiLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors"
                >
                  <Wrench className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
                  Debug Syntax
                </button>
                <button
                  type="button"
                  onClick={() => handleRunAi('explain')}
                  disabled={aiLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
                  Explain Logic
                </button>
                <button
                  type="button"
                  onClick={() => handleRunAi('optimize')}
                  disabled={aiLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors"
                >
                  <Zap className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
                  Optimize Code
                </button>
              </div>

              <div className="mt-3">
                <label htmlFor="ai-prompt-input" className="sr-only">
                  Ask AI about this file
                </label>
                <div className="flex gap-2">
                  <input
                    id="ai-prompt-input"
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Optional instruction (e.g. add recursion)..."
                    className="flex-1 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-xs text-slate-900 dark:text-[#E6EDF3] placeholder:text-slate-400 dark:placeholder:text-[#8B949E] focus:outline-none focus:border-[#F5C451]"
                  />
                  <button
                    type="button"
                    onClick={() => handleRunAi()}
                    disabled={aiLoading}
                    className="rounded-xl px-3.5 py-2 text-xs font-semibold hover:brightness-105 whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    {aiLoading ? 'Running...' : 'Ask AI'}
                  </button>
                </div>
              </div>

              {aiError && (
                <div role="alert" className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-400">
                  {aiError}
                </div>
              )}

              <div className="mt-4 flex-1 overflow-y-auto space-y-3 text-xs leading-relaxed">
                {aiLoading ? (
                  <div className="py-10 text-center text-slate-500 dark:text-[#8B949E]">
                    Analyzing {selected.fileName}...
                  </div>
                ) : aiBlocks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#2A313C] p-5 text-center text-slate-500 dark:text-[#8B949E]">
                    Choose an action above to generate boilerplate, catch syntax issues, explain logic step-by-step, or optimize complexity.
                  </div>
                ) : (
                  aiBlocks.map((block, idx) =>
                    block.type === 'code' ? (
                      <div
                        key={idx}
                        className="rounded-xl border border-[#2A313C] bg-[#0D1117] text-[#E6EDF3] overflow-hidden"
                      >
                        <div className="flex items-center justify-between border-b border-[#2A313C] px-3 py-1.5 text-[11px] text-[#8B949E]">
                          <span className="font-mono">{block.lang}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(block.content);
                                setCopiedIdx(idx);
                                setTimeout(() => setCopiedIdx(null), 1500);
                              }}
                              className="inline-flex items-center gap-1 hover:text-[#E6EDF3]"
                            >
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              {copiedIdx === idx ? 'Copied' : 'Copy'}
                            </button>
                            {isTextEditable && (
                              <button
                                type="button"
                                onClick={() => setCodeContent(block.content)}
                                className="font-semibold text-[#F5C451] hover:underline"
                              >
                                Apply to Editor
                              </button>
                            )}
                          </div>
                        </div>
                        <pre className="p-3 font-mono text-[11.5px] overflow-x-auto leading-5">
                          {block.content}
                        </pre>
                      </div>
                    ) : (
                      <p
                        key={idx}
                        className="text-slate-700 dark:text-[#E6EDF3] whitespace-pre-line"
                      >
                        {block.content}
                      </p>
                    ),
                  )
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};

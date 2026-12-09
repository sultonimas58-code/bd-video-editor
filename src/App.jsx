import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, AudioWaveform, ChevronDown, CircleHelp, Clapperboard, Clock3, Download,
  FileImage, FileVideo, FolderOpen, Gauge, GripVertical, Image as ImageIcon, Layers3,
  Maximize2, Menu, Minus, MonitorPlay, MoreHorizontal, Music2, PanelLeft, PanelRight,
  Pause, Play, Plus, Redo2, RotateCcw, Save, Scissors, Search, Settings2, Sparkles,
  SlidersHorizontal, Square, Trash2, Type, Undo2, Upload, Video, Volume2, WandSparkles, X, ZoomIn, ZoomOut
} from 'lucide-react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

const TRACKS = [
  { id: 'video1', label: 'VIDEO 01', type: 'video' },
  { id: 'video2', label: 'VIDEO 02', type: 'video' },
  { id: 'overlay1', label: 'OVERLAY', type: 'overlay' },
  { id: 'text1', label: 'TEXT', type: 'text' },
  { id: 'audio1', label: 'AUDIO 01', type: 'audio' },
  { id: 'music1', label: 'MUSIC', type: 'music' }
];
const FILTERS = ['none', 'grayscale', 'sepia', 'contrast', 'saturate', 'blur'];
const COLORS = ['#18b9db', '#6e5cff', '#e8a442', '#e86e87', '#53c78b', '#9f7aea'];

function uid() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
function formatTime(value = 0) {
  const total = Math.max(0, Math.floor(value));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}` : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
function formatBytes(value = 0) {
  if (!Number.isFinite(value)) return '—';
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 ** 2).toFixed(1)} MB`;
}
function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}
function mediaColor(kind, index = 0) {
  if (kind === 'video') return '#18b9db';
  if (kind === 'audio') return '#e8a442';
  if (kind === 'image') return '#6e5cff';
  if (kind === 'text') return '#e86e87';
  return COLORS[index % COLORS.length];
}
function mediaType(file) {
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  if (file.type.startsWith('image/')) return 'image';
  return 'asset';
}
function getDuration(file, url) {
  return new Promise((resolve) => {
    if (file.type.startsWith('video/') || file.type.startsWith('audio/')) {
      const element = document.createElement(file.type.startsWith('video/') ? 'video' : 'audio');
      element.preload = 'metadata';
      element.onloadedmetadata = () => resolve(Number.isFinite(element.duration) ? element.duration : 5);
      element.onerror = () => resolve(5);
      element.src = url;
      return;
    }
    if (file.type.startsWith('image/')) {
      const image = new Image();
      image.onload = () => resolve(5);
      image.onerror = () => resolve(5);
      image.src = url;
      return;
    }
    resolve(5);
  });
}

function App() {
  const [projectName, setProjectName] = useState('BD Video Project 01');
  const [media, setMedia] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [libraryTab, setLibraryTab] = useState('all');
  const [query, setQuery] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(60);
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [showExport, setShowExport] = useState(false);
  const [exportFormat, setExportFormat] = useState('mp4');
  const [exportQuality, setExportQuality] = useState('high');
  const [exportBusy, setExportBusy] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [status, setStatus] = useState('Ready to edit');
  const [activeInspectorTab, setActiveInspectorTab] = useState('properties');
  const [dark, setDark] = useState(true);
  const [mobilePanel, setMobilePanel] = useState('library');
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const timelineRef = useRef(null);
  const ffmpegRef = useRef(null);

  const selected = media.find((item) => item.id === selectedId) || null;
  const timelineDuration = Math.max(15, ...media.map((item) => item.start + item.duration));
  const visibleMedia = useMemo(() => media.filter((item) => {
    const tabMatch = libraryTab === 'all' || item.kind === libraryTab;
    return tabMatch && item.name.toLowerCase().includes(query.toLowerCase());
  }), [media, libraryTab, query]);

  useEffect(() => {
    if (!selected) return;
    setCurrentTime(Math.min(Math.max(selected.start, currentTime), selected.start + selected.duration));
    setPlaying(false);
  }, [selectedId]);

  useEffect(() => {
    if (!playing || !selected || !videoRef.current || !['video', 'audio'].includes(selected.kind)) return undefined;
    const timer = window.setInterval(() => {
      const localTime = videoRef.current?.currentTime || 0;
      const nextTime = selected.start + localTime;
      setCurrentTime(nextTime);
      if (nextTime >= selected.start + selected.duration - 0.05) {
        videoRef.current.pause();
        setPlaying(false);
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [playing, selected]);

  function pushHistory(nextMedia) {
    setHistory((items) => [...items.slice(-19), media]);
    setFuture([]);
    setMedia(nextMedia);
  }
  function chooseMedia(item) {
    setSelectedId(item.id);
    setCurrentTime(item.start);
    setStatus(`${item.name} selected`);
  }
  async function importFiles(event) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    const incoming = [];
    for (const file of files) {
      const url = URL.createObjectURL(file);
      const kind = mediaType(file);
      const duration = await getDuration(file, url);
      const sameKind = incoming.filter((item) => item.kind === kind).length;
      incoming.push({ id: uid(), file, url, kind, name: file.name, size: file.size, duration, start: 0, inPoint: 0, outPoint: duration, track: kind === 'audio' ? 'audio1' : kind === 'image' ? 'overlay1' : 'video1', color: mediaColor(kind, sameKind), x: 0, y: 0, scale: 100, rotation: 0, opacity: 100, volume: 100, filter: 'none', text: '' });
    }
    const next = [...media, ...incoming];
    pushHistory(next);
    setSelectedId(incoming[0].id);
    setStatus(`${incoming.length} media added to project`);
    event.target.value = '';
  }
  function addTextClip() {
    const item = { id: uid(), kind: 'text', name: 'Title Card', size: 0, duration: 5, start: Math.min(currentTime, timelineDuration), inPoint: 0, outPoint: 5, track: 'text1', color: '#e86e87', x: 0, y: 0, scale: 100, rotation: 0, opacity: 100, volume: 100, filter: 'none', text: 'BD STUDIOS' };
    pushHistory([...media, item]);
    setSelectedId(item.id);
    setStatus('Text clip added to timeline');
  }
  function updateSelected(patch) {
    if (!selected) return;
    const next = media.map((item) => item.id === selected.id ? { ...item, ...patch } : item);
    setMedia(next);
  }
  function updateSelectedWithHistory(patch) {
    if (!selected) return;
    const next = media.map((item) => item.id === selected.id ? { ...item, ...patch } : item);
    pushHistory(next);
  }
  function removeSelected() {
    if (!selected) return;
    pushHistory(media.filter((item) => item.id !== selected.id));
    if (videoRef.current) videoRef.current.pause();
    setSelectedId(null);
    setPlaying(false);
    setStatus('Clip removed from timeline');
  }
  function splitSelected() {
    if (!selected || selected.kind === 'text' || currentTime <= selected.start + 0.15 || currentTime >= selected.start + selected.duration - 0.15) return;
    const firstDuration = currentTime - selected.start;
    const secondDuration = selected.duration - firstDuration;
    const first = { ...selected, duration: firstDuration, outPoint: selected.inPoint + firstDuration };
    const second = { ...selected, id: uid(), name: `${selected.name} — split`, start: currentTime, duration: secondDuration, inPoint: selected.inPoint + firstDuration };
    pushHistory(media.flatMap((item) => item.id === selected.id ? [first, second] : [item]));
    setSelectedId(second.id);
    setStatus('Clip split at playhead');
  }
  function trimSelected(edge, value) {
    if (!selected) return;
    if (edge === 'in') {
      const nextIn = Math.min(Number(value), selected.outPoint - 0.1);
      updateSelectedWithHistory({ inPoint: nextIn, duration: selected.outPoint - nextIn });
    } else {
      const nextOut = Math.max(Number(value), selected.inPoint + 0.1);
      updateSelectedWithHistory({ outPoint: nextOut, duration: nextOut - selected.inPoint });
    }
    setStatus('Clip trim updated');
  }
  function setPlayhead(value) {
    const time = Math.max(0, Math.min(timelineDuration, Number(value)));
    setCurrentTime(time);
    if (videoRef.current && selected && ['video', 'audio'].includes(selected.kind)) videoRef.current.currentTime = Math.max(0, time - selected.start + selected.inPoint);
  }
  function handleTimelineClick(event) {
    const rect = timelineRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPlayhead(((event.clientX - rect.left) / rect.width) * timelineDuration);
  }
  function togglePlay() {
    if (!selected || !['video', 'audio'].includes(selected.kind)) {
      setStatus('Select a video or audio clip to preview');
      return;
    }
    if (!videoRef.current) return;
    if (playing) {
      videoRef.current.pause();
      setPlaying(false);
    } else {
      videoRef.current.currentTime = Math.max(0, currentTime - selected.start + selected.inPoint);
      videoRef.current.play();
      setPlaying(true);
    }
  }
  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setFuture((items) => [...items, media]);
    setMedia(previous);
    setHistory((items) => items.slice(0, -1));
    setStatus('Undo');
  }
  function redo() {
    const next = future.at(-1);
    if (!next) return;
    setHistory((items) => [...items, media]);
    setMedia(next);
    setFuture((items) => items.slice(0, -1));
    setStatus('Redo');
  }
  function saveProject() {
    const project = { version: 1, name: projectName, savedAt: new Date().toISOString(), clips: media.map(({ file, url, ...item }) => item), timelineDuration };
    saveBlob(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }), `${projectName.replace(/\s+/g, '-').toLowerCase()}.bdproject.json`);
    setStatus('Project metadata saved');
  }
  async function loadFfmpeg() {
    if (ffmpegRef.current) return ffmpegRef.current;
    const engine = new FFmpeg();
    engine.on('progress', ({ progress }) => setExportProgress(Math.round(progress * 100)));
    const base = '/ffmpeg';
    const coreURL = await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript');
    const wasmURL = await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm');
    await engine.load({ coreURL, wasmURL });
    ffmpegRef.current = engine;
    return engine;
  }
  async function exportProject() {
    const source = media.find((item) => item.kind === 'video') || media.find((item) => item.kind === 'image');
    if (!source?.file) {
      setStatus('Import a video or image before exporting');
      return;
    }
    setExportBusy(true);
    setExportProgress(0);
    setStatus('Loading local FFmpeg engine…');
    try {
      const engine = await loadFfmpeg();
      const ext = source.name.split('.').pop()?.toLowerCase() || 'mp4';
      const input = `source.${ext}`;
      const output = `bd-video-editor.${exportFormat}`;
      try { await engine.deleteFile(input); } catch {}
      try { await engine.deleteFile(output); } catch {}
      await engine.writeFile(input, await fetchFile(source.file));
      const crf = exportQuality === 'low' ? 34 : exportQuality === 'medium' ? 28 : exportQuality === 'high' ? 22 : 18;
      let args = ['-y', '-ss', String(source.inPoint || 0), '-t', String(source.duration || 5), '-i', input];
      if (exportFormat === 'gif') args.push('-vf', 'fps=15,scale=960:-1', '-an', '-loop', '0');
      else if (exportFormat === 'webm') args.push('-vf', 'scale=1280:-2', '-c:v', 'libvpx-vp9', '-crf', String(crf), '-b:v', '0', '-c:a', 'libopus');
      else args.push('-vf', 'scale=1280:-2', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart');
      args.push(output);
      await engine.exec(args);
      const data = await engine.readFile(output);
      const mime = exportFormat === 'mp4' ? 'video/mp4' : exportFormat === 'webm' ? 'video/webm' : 'image/gif';
      saveBlob(new Blob([data], { type: mime }), output);
      setStatus(`Export complete · ${formatBytes(data.length)}`);
    } catch (error) {
      setStatus(`Export failed: ${error.message}`);
    } finally {
      setExportBusy(false);
    }
  }
  const previewStyle = selected ? { transform: `translate(${selected.x}px, ${selected.y}px) scale(${selected.scale / 100}) rotate(${selected.rotation}deg)`, opacity: selected.opacity / 100, filter: selected.filter === 'none' ? undefined : `${selected.filter}(${selected.filter === 'blur' ? 4 : selected.filter === 'contrast' ? 1.35 : 1.6}${selected.filter === 'blur' ? 'px' : ''})` } : {};
  const playheadLeft = `${(currentTime / timelineDuration) * 100}%`;

  return <div className={`editor-app ${dark ? 'theme-dark' : 'theme-light'}`}>
    <header className="topbar">
      <div className="brand"><div className="brand-mark">BD</div><div><strong>BD VIDEO EDITOR</strong><small>BD STUDIOS BLITAR <span>•</span> v1.0</small></div></div>
      <div className="project-name"><Clapperboard size={15} /><input value={projectName} onChange={(event) => setProjectName(event.target.value)} /><ChevronDown size={14} /></div>
      <div className="top-actions"><button title="New project" onClick={() => { setMedia([]); setSelectedId(null); setStatus('New project created'); }}><Plus size={16} /><span>New</span></button><button title="Import media" onClick={() => fileInputRef.current?.click()}><FolderOpen size={16} /><span>Open</span></button><button title="Save project" onClick={saveProject}><Save size={16} /><span>Save</span></button><span className="top-divider" /><button title="Undo" disabled={!history.length} onClick={undo}><Undo2 size={16} /></button><button title="Redo" disabled={!future.length} onClick={redo}><Redo2 size={16} /></button><button className="export-top" onClick={() => setShowExport((value) => !value)}><Download size={16} /> Export</button><button className="icon-button" title="Toggle theme" onClick={() => setDark((value) => !value)}><MonitorPlay size={16} /></button><button className="icon-button" title="Settings"><Settings2 size={16} /></button></div>
      {showExport && <div className="export-menu"><div className="export-menu-title"><b>Export project</b><button onClick={() => setShowExport(false)}><X size={15} /></button></div><label>Format<select value={exportFormat} onChange={(event) => setExportFormat(event.target.value)}><option value="mp4">MP4 · H.264 + audio</option><option value="webm">WebM · VP9 + audio</option><option value="gif">GIF · no audio</option></select></label><label>Quality<select value={exportQuality} onChange={(event) => setExportQuality(event.target.value)}><option value="low">Low · smaller</option><option value="medium">Medium</option><option value="high">High</option><option value="very-high">Very high</option></select></label><button className="export-run" disabled={exportBusy} onClick={exportProject}>{exportBusy ? `Exporting ${exportProgress}%` : 'Start export'}<Download size={15} /></button></div>}
    </header>
    <input ref={fileInputRef} type="file" multiple accept="video/*,audio/*,image/*" onChange={importFiles} hidden />
    <div className="editor-layout">
      <aside className={`panel library-panel ${mobilePanel === 'library' ? 'mobile-visible' : ''}`}><div className="panel-top"><div><b>Media Library</b><small>{media.length} assets in project</small></div><button className="square-button" onClick={() => fileInputRef.current?.click()}><Plus size={16} /></button></div><div className="library-tabs"><button className={libraryTab === 'all' ? 'active' : ''} onClick={() => setLibraryTab('all')}>All</button><button className={libraryTab === 'video' ? 'active' : ''} onClick={() => setLibraryTab('video')}><Video size={13} /> Video</button><button className={libraryTab === 'audio' ? 'active' : ''} onClick={() => setLibraryTab('audio')}><Music2 size={13} /> Audio</button><button className={libraryTab === 'image' ? 'active' : ''} onClick={() => setLibraryTab('image')}><ImageIcon size={13} /> Image</button></div><div className="search-field"><Search size={14} /><input placeholder="Search media..." value={query} onChange={(event) => setQuery(event.target.value)} /></div><button className="import-dropzone" onClick={() => fileInputRef.current?.click()}><Upload size={17} /><b>Import media</b><span>Video, audio, images</span></button><div className="media-list">{visibleMedia.length ? visibleMedia.map((item) => <button className={`media-item ${selectedId === item.id ? 'selected' : ''}`} key={item.id} onClick={() => chooseMedia(item)}><div className="media-thumb" style={{ '--thumb-color': item.color }}>{item.kind === 'video' ? <FileVideo size={19} /> : item.kind === 'audio' ? <AudioWaveform size={19} /> : item.kind === 'image' ? <FileImage size={19} /> : <Type size={19} />}<span>{formatTime(item.duration)}</span></div><div className="media-meta"><b>{item.name}</b><small>{item.kind.toUpperCase()} · {formatBytes(item.size)}</small></div><MoreHorizontal size={15} /></button>) : <div className="empty-library"><Layers3 size={26} /><b>Your media library is empty</b><span>Import assets to begin editing.</span></div>}</div><div className="library-footer"><button onClick={addTextClip}><Type size={15} /> Text</button><button onClick={() => setStatus('More asset types will be added in the next engine update')}><Sparkles size={15} /> Effects</button></div></aside>
      <main className="center-column"><div className="workspace-toolbar"><div className="breadcrumbs"><span>PROJECT</span><ChevronDown size={13} /><b>{projectName}</b></div><div className="workspace-tools"><button className={mobilePanel === 'library' ? 'active' : ''} onClick={() => setMobilePanel('library')}><PanelLeft size={15} /> Library</button><button className={mobilePanel === 'inspector' ? 'active' : ''} onClick={() => setMobilePanel('inspector')}><PanelRight size={15} /> Inspector</button></div></div><section className="monitor-card"><div className="monitor-head"><div className="monitor-label"><span className="live-dot" /> PROGRAM MONITOR <small>{selected?.name || 'No clip selected'}</small></div><div className="monitor-actions"><button><Maximize2 size={14} /></button><button><MoreHorizontal size={15} /></button></div></div><div className="monitor-stage"><div className="safe-area" />{selected?.kind === 'video' && <video ref={videoRef} key={selected.id} src={selected.url} style={previewStyle} onLoadedMetadata={() => { if (videoRef.current) videoRef.current.currentTime = selected.inPoint || 0; }} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} playsInline />}{selected?.kind === 'audio' && <div className="audio-monitor"><AudioWaveform size={58} /><b>{selected.name}</b><span>Audio clip selected</span></div>}{selected?.kind === 'image' && <img src={selected.url} alt={selected.name} style={previewStyle} />}{selected?.kind === 'text' && <div className="text-preview" style={previewStyle}>{selected.text}</div>}{!selected && <div className="monitor-empty"><MonitorPlay size={44} /><b>Preview monitor</b><span>Import media and select a clip to preview</span></div>}<div className="timecode-overlay">{formatTime(currentTime)} <span>/</span> {formatTime(timelineDuration)}</div></div><div className="transport"><button onClick={() => setPlayhead(0)}><RotateCcw size={15} /></button><button onClick={() => setPlayhead(Math.max(0, currentTime - 1 / 30))}><Scissors size={14} /></button><button className="play-button" onClick={togglePlay}>{playing ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}</button><button onClick={() => { if (videoRef.current) videoRef.current.pause(); setPlaying(false); }}><Square size={14} fill="currentColor" /></button><div className="transport-time">{formatTime(currentTime)} <span>/</span> {formatTime(timelineDuration)}</div><input className="monitor-scrub" type="range" min="0" max={timelineDuration} step="0.01" value={currentTime} onChange={(event) => setPlayhead(event.target.value)} /><button><Volume2 size={15} /></button><button><Maximize2 size={15} /></button></div></section><section className="quick-tools"><button className="active"><MousePointerIcon /> Select</button><button onClick={splitSelected}><Scissors size={14} /> Split</button><button onClick={addTextClip}><Type size={14} /> Text</button><button onClick={() => setStatus('Marker added at playhead')}><Plus size={14} /> Marker</button><span /><small><Clock3 size={13} /> {formatTime(currentTime)} / {formatTime(timelineDuration)}</small></section></main>
      <aside className={`panel inspector-panel ${mobilePanel === 'inspector' ? 'mobile-visible' : ''}`}><div className="panel-top"><div><b>Inspector</b><small>{selected ? selected.name : 'Select a clip'}</small></div><button className="square-button"><MoreHorizontal size={16} /></button></div><div className="inspector-tabs"><button className={activeInspectorTab === 'properties' ? 'active' : ''} onClick={() => setActiveInspectorTab('properties')}>Properties</button><button className={activeInspectorTab === 'effects' ? 'active' : ''} onClick={() => setActiveInspectorTab('effects')}>Effects</button><button className={activeInspectorTab === 'audio' ? 'active' : ''} onClick={() => setActiveInspectorTab('audio')}>Audio</button></div>{!selected ? <div className="inspector-empty"><SlidersHorizontal size={27} /><b>No clip selected</b><span>Select a timeline clip to edit its properties.</span></div> : activeInspectorTab === 'properties' ? <div className="inspector-content"><div className="selected-title"><div className="selected-icon" style={{ background: selected.color }}>{selected.kind === 'text' ? <Type size={15} /> : selected.kind === 'video' ? <Video size={15} /> : <Layers3 size={15} />}</div><div><b>{selected.name}</b><small>{selected.kind.toUpperCase()} CLIP</small></div></div><InspectorSection title="Transform"><div className="field-grid"><NumberField label="X" value={selected.x} onChange={(value) => updateSelected({ x: value })} /><NumberField label="Y" value={selected.y} onChange={(value) => updateSelected({ y: value })} /><NumberField label="Scale" suffix="%" value={selected.scale} onChange={(value) => updateSelected({ scale: value })} /><NumberField label="Rotate" suffix="°" value={selected.rotation} onChange={(value) => updateSelected({ rotation: value })} /></div><RangeField label="Opacity" value={selected.opacity} suffix="%" onChange={(value) => updateSelected({ opacity: value })} /></InspectorSection><InspectorSection title="Timing"><NumberField label="In point" suffix="s" value={selected.inPoint.toFixed(2)} onChange={(value) => trimSelected('in', value)} /><NumberField label="Out point" suffix="s" value={selected.outPoint.toFixed(2)} onChange={(value) => trimSelected('out', value)} /><div className="timing-readout">Duration <b>{formatTime(selected.duration)}</b></div></InspectorSection>{selected.kind === 'text' && <InspectorSection title="Text"><textarea value={selected.text} onChange={(event) => updateSelected({ text: event.target.value })} /><div className="field-grid"><NumberField label="Font size" suffix="px" value={selected.fontSize || 48} onChange={(value) => updateSelected({ fontSize: value })} /><label className="color-control">Color<input type="color" value={selected.textColor || '#ffffff'} onChange={(event) => updateSelected({ textColor: event.target.value })} /></label></div></InspectorSection>}<button className="delete-clip" onClick={removeSelected}><Trash2 size={14} /> Delete selected clip</button></div> : activeInspectorTab === 'effects' ? <div className="inspector-content"><InspectorSection title="Video effects"><div className="effect-grid">{FILTERS.map((filter) => <button className={selected.filter === filter ? 'active' : ''} key={filter} onClick={() => updateSelected({ filter })}>{filter === 'none' ? 'Original' : filter}</button>)}</div></InspectorSection><InspectorSection title="Enhancement"><RangeField label="Sharpen" value={selected.sharpen || 0} suffix="%" onChange={(value) => updateSelected({ sharpen: value })} /><RangeField label="Brightness" value={selected.brightness || 100} suffix="%" onChange={(value) => updateSelected({ brightness: value })} /></InspectorSection></div> : <div className="inspector-content"><InspectorSection title="Audio mix"><RangeField label="Volume" value={selected.volume} suffix="%" onChange={(value) => updateSelected({ volume: value })} /><RangeField label="Fade in" value={selected.fadeIn || 0} suffix="s" onChange={(value) => updateSelected({ fadeIn: value })} /><RangeField label="Fade out" value={selected.fadeOut || 0} suffix="s" onChange={(value) => updateSelected({ fadeOut: value })} /></InspectorSection></div>}</aside>
    </div>
    <section className="timeline-panel"><div className="timeline-head"><div className="timeline-title"><b>Timeline</b><span>24 FPS</span><span>1920 × 1080</span></div><div className="timeline-actions"><button onClick={() => setStatus('Add a track from the track menu')}><Plus size={14} /> Track</button><button onClick={splitSelected}><Scissors size={14} /> Split</button><button onClick={removeSelected}><Trash2 size={14} /></button><span className="timeline-divider" /><button onClick={() => setZoom(Math.max(30, zoom - 10))}><ZoomOut size={14} /></button><input type="range" min="30" max="100" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /><button onClick={() => setZoom(Math.min(100, zoom + 10))}><ZoomIn size={14} /></button></div></div><div className="timeline-body"><div className="track-labels"><div className="ruler-spacer" />{TRACKS.map((track) => <div className="track-label" key={track.id}><GripVertical size={12} /><span>{track.label}</span><button><Volume2 size={12} /></button></div>)}</div><div className="timeline-scroll"><div className="ruler" ref={timelineRef} onClick={handleTimelineClick}>{Array.from({ length: Math.ceil(timelineDuration / 5) + 1 }, (_, index) => <span style={{ left: `${(index * 5 / timelineDuration) * 100}%` }} key={index}>{formatTime(index * 5)}</span>)}</div>{TRACKS.map((track) => <div className="track-lane" key={track.id} onClick={handleTimelineClick}>{media.filter((item) => item.track === track.id).map((item) => <button key={item.id} className={`timeline-clip ${selectedId === item.id ? 'selected' : ''}`} style={{ left: `${(item.start / timelineDuration) * 100}%`, width: `${Math.max(4, (item.duration / timelineDuration) * 100)}%`, '--clip-color': item.color }} onClick={(event) => { event.stopPropagation(); chooseMedia(item); }}><span>{item.name}</span><small>{formatTime(item.duration)}</small></button>)}</div>)}</div><div className="playhead" style={{ left: `calc(92px + ${playheadLeft} * (100% - 92px) / 100)` }} /></div></section>
    <footer className="statusbar"><span><Activity size={13} /> {status}</span><span>Local processing <i /> Auto-save off <i /> <CircleHelp size={13} /></span></footer>
  </div>;
}

function MousePointerIcon() { return <span className="pointer-icon">↖</span>; }
function InspectorSection({ title, children }) { return <section className="inspector-section"><div className="section-label">{title}</div>{children}</section>; }
function NumberField({ label, value, suffix, onChange }) { return <label className="number-field"><span>{label}</span><input type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} /><small>{suffix || ''}</small></label>; }
function RangeField({ label, value, suffix, onChange }) { return <label className="range-field"><span>{label}<b>{value}{suffix}</b></span><input type="range" min="0" max="100" value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>; }

export default App;

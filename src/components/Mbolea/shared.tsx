// Shared building blocks for the Mbolea Sahihi tab and the Crops page.

import React, { useId, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, ClipboardPen, Crosshair, Loader2, MapPin, Share2, MessageCircle, MessageSquareText, FileDown, Pencil } from 'lucide-react';
import { ManualReadingSheet } from '../Dashboard/ManualReadings';
import { TZ_REGIONS, type TzRegion } from '../../data/tz';
import { useSensorData } from '../../context/SensorDataContext';
import { useNotification } from '../../hooks/use-notification';
import { detectRegion, useMboleaSettings } from '../../services/mbolea/settings';
import { regionalSoil, type SoilInput, type SoilSource } from '../../services/mbolea/soil';
import { fromAnalysis, fromSensor, loadSavedAnalyses } from '../../services/mbolea/soilSources';
import { fmt, useMboleaT } from '../../i18n/mbolea';

// ----------------------------------------------------------- surfaces ----

/** Inset grouped card – the basic surface of the planner. */
export const Panel = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <section className={`bg-card rounded-[22px] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_0_0_1px_hsl(var(--border)/0.6)] ${className}`}>
    {children}
  </section>
);

export const PanelTitle = ({ icon: Icon, children, aside }: {
  icon?: React.ComponentType<{ className?: string }>; children: React.ReactNode; aside?: React.ReactNode;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-3">
    <h2 className="text-[17px] font-semibold tracking-[-0.01em] flex items-center gap-2.5 min-w-0">
      {Icon && (
        <span className="w-7 h-7 rounded-[9px] bg-primary/15 text-primary flex items-center justify-center flex-shrink-0">
          <Icon className="w-4 h-4" />
        </span>
      )}
      <span>{children}</span>
    </h2>
    {aside && <div className="flex-shrink-0">{aside}</div>}
  </div>
);

/** Small caps-free section label that sits above a group, iOS style. */
export const SectionLabel = ({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) => (
  <div className="flex items-end justify-between gap-3 px-1 pb-2">
    <h2 className="text-[20px] font-bold tracking-[-0.02em]">{children}</h2>
    {aside}
  </div>
);

/** Segmented control. The thumb glides between options on a critically damped spring. */
export function Segmented<T extends string>({ value, options, onChange, size = 'md' }: {
  value: T; options: { value: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void; size?: 'sm' | 'md';
}) {
  const id = useId();
  return (
    <div role="tablist" className="flex p-[3px] bg-muted rounded-[12px] overflow-x-auto no-scrollbar">
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={`relative flex-1 whitespace-nowrap rounded-[9px] font-medium disabled:opacity-35 transition-colors duration-200 ${
              size === 'sm' ? 'text-[13px] px-2.5 py-1.5' : 'text-[15px] px-3 py-2'
            } ${active ? 'text-foreground' : 'text-muted-foreground'}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-[9px] bg-white dark:bg-[hsl(150_14%_22%)] shadow-[0_1px_3px_rgba(0,0,0,0.12),0_0_0_0.5px_rgba(0,0,0,0.04)]"
                transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Horizontal meter; tone reflects how good the value is, all in the green family. */
export const Meter = ({ value, className = '' }: { value: number; className?: string }) => {
  const pct = Math.max(0, Math.min(100, value));
  const tone = pct >= 70 ? 'bg-green-600' : pct >= 40 ? 'bg-emerald-400' : 'bg-lime-400';
  return (
    <div className={`h-2 bg-muted rounded-full overflow-hidden ${className}`}>
      <div className={`h-full rounded-full transition-all duration-700 ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
};

export const levelTone = (level: string) =>
  level === 'low' ? 'bg-lime-100 text-lime-800 dark:bg-lime-900/40 dark:text-lime-200'
    : level === 'high' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
      : level === 'unknown' ? 'bg-muted text-muted-foreground'
        : 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200';

// -------------------------------------------------------------- region ----

export function RegionPicker() {
  const m = useMboleaT();
  const { settings, update } = useMboleaSettings();
  const { showNotification } = useNotification();
  const [busy, setBusy] = useState(false);

  const locate = async () => {
    setBusy(true);
    const r = await detectRegion();
    setBusy(false);
    if (r) {
      update({ regionId: r.id });
      showNotification(`${m.region}: ${r.name}`, 'success');
    } else {
      showNotification(m.gpsFailed, 'warning');
    }
  };

  return (
    <div className="flex gap-2">
      <label className="relative flex-1 min-w-0">
        <span className="sr-only">{m.region}</span>
        <MapPin className="w-4 h-4 text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <select
          value={settings.regionId}
          onChange={(e) => update({ regionId: e.target.value })}
          className="w-full appearance-none bg-muted/70 rounded-[14px] pl-9 pr-8 h-11 text-[15px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          {[...TZ_REGIONS].sort((a, b) => a.name.localeCompare(b.name)).map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
        <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
      </label>
      <button
        type="button"
        onClick={locate}
        disabled={busy}
        title={m.useGps}
        aria-label={m.useGps}
        className="press flex-shrink-0 w-11 h-11 rounded-[14px] bg-primary/15 flex items-center justify-center text-primary disabled:opacity-60"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crosshair className="w-4 h-4" />}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- soil ----

const SOURCE_KEY = 'mbolea.soilSource';

/** Chooses where soil numbers come from and returns a normalised SoilInput. */
export function useSoilInput(region: TzRegion) {
  const m = useMboleaT();
  const { soilHealth, isConnected, manualReading } = useSensorData();
  const saved = useMemo(loadSavedAnalyses, []);
  const [source, setSourceState] = useState<SoilSource>(() => {
    try {
      const s = localStorage.getItem(SOURCE_KEY) as SoilSource | null;
      if (s) return s;
    } catch { /* ignore */ }
    return saved.length ? 'saved' : 'regional';
  });
  const [savedId, setSavedId] = useState<number | undefined>(saved[0]?.id);

  const setSource = (s: SoilSource) => {
    setSourceState(s);
    try { localStorage.setItem(SOURCE_KEY, s); } catch { /* ignore */ }
  };

  // If the preferred source is unavailable, fall back gracefully.
  const effective: SoilSource =
    source === 'sensor' && !isConnected ? (saved.length ? 'saved' : 'regional')
      : source === 'saved' && !saved.length ? 'regional'
        : source === 'manual' && !manualReading ? 'regional'
          : source;

  const soil: SoilInput = useMemo(() => {
    const regional = regionalSoil(region.soil, region.name) ?? { source: 'regional', label: region.name, ph: 6.0 };
    if (effective === 'sensor') return fromSensor(soilHealth, m.currentReading);
    if (effective === 'saved') {
      const a = saved.find((x) => x.id === savedId) ?? saved[0];
      return fromAnalysis(a);
    }
    if (effective === 'manual' && manualReading) {
      const d = manualReading.data;
      return {
        source: 'manual', label: manualReading.name, ph: d.ph,
        nitrogen: d.nitrogen, phosphorus: d.phosphorus, potassium: d.potassium,
        clayPct: region.soil?.clayPct, organicCarbonGkg: region.soil?.organicCarbonGkg,
      };
    }
    return regional;
  }, [effective, soilHealth, saved, savedId, manualReading, region, m]);

  return { soil, source, effective, setSource, saved, savedId, setSavedId, manualReading, sensorAvailable: isConnected };
}

export function SoilSourcePicker({ state }: { state: ReturnType<typeof useSoilInput> }) {
  const m = useMboleaT();
  const { source, effective, setSource, saved, savedId, setSavedId, manualReading, sensorAvailable, soil } = state;
  const [sheet, setSheet] = useState(false);

  return (
    <div className="space-y-3">
      <Segmented
        size="sm"
        value={source}
        onChange={(v) => setSource(v as SoilSource)}
        options={[
          { value: 'sensor', label: m.sources.sensor, disabled: !sensorAvailable },
          { value: 'saved', label: m.sources.saved, disabled: !saved.length },
          { value: 'manual', label: m.sources.manual },
          { value: 'regional', label: m.sources.regional },
        ]}
      />

      {source === 'saved' && saved.length > 0 && (
        <label className="relative block">
          <select
            value={savedId}
            onChange={(e) => setSavedId(Number(e.target.value))}
            className="w-full appearance-none bg-muted/70 rounded-[14px] px-3 pr-8 h-11 text-[15px]"
          >
            {saved.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · {new Date(a.timestamp).toLocaleDateString()} · pH {a.averageData.ph.toFixed(1)}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        </label>
      )}

      {source === 'manual' && (
        <button
          type="button"
          onClick={() => setSheet(true)}
          className="press w-full flex items-center gap-3 bg-muted/70 rounded-[14px] px-3 py-2.5 text-left"
        >
          <span className="w-8 h-8 rounded-[10px] bg-primary/15 text-primary flex items-center justify-center flex-shrink-0">
            <ClipboardPen className="w-4 h-4" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[15px] font-medium truncate">{manualReading ? manualReading.name : m.manual.add}</span>
            <span className="block text-xs text-muted-foreground truncate">
              {manualReading
                ? `pH ${manualReading.data.ph.toFixed(1)} · N ${manualReading.data.nitrogen.toFixed(0)} · P ${manualReading.data.phosphorus.toFixed(0)} · K ${manualReading.data.potassium.toFixed(0)}`
                : m.manual.subtitle}
            </span>
          </span>
          <Pencil className="w-4 h-4 text-primary flex-shrink-0" />
        </button>
      )}

      {effective === 'regional' && (
        <p className="text-[13px] leading-snug text-muted-foreground">
          {fmt(m.regionalNote, { region: soil.label ?? '' })}
        </p>
      )}
      {effective !== 'regional' && (
        <p className="text-[13px] leading-snug text-muted-foreground">{m.probeNote}</p>
      )}

      <ManualReadingSheet open={sheet} onOpenChange={setSheet} />
    </div>
  );
}

// -------------------------------------------------------------- export ----

export function ShareBar({ onWhatsApp, onSms, onShare, onPdf }: {
  onWhatsApp?: () => void; onSms?: () => void; onShare?: () => Promise<void>; onPdf: () => Promise<void>;
}) {
  const m = useMboleaT();
  const [busy, setBusy] = useState<string | null>(null);
  const run = (key: string, fn?: () => void | Promise<void>) => async () => {
    if (!fn || busy) return;
    setBusy(key);
    try { await fn(); } finally { setBusy(null); }
  };
  const btn = 'press flex flex-col items-center justify-center gap-1.5 h-[68px] rounded-[18px] text-xs font-medium disabled:opacity-60';
  const items = [
    onWhatsApp && { key: 'wa', label: m.whatsapp, icon: MessageCircle, fn: onWhatsApp },
    onSms && { key: 'sms', label: m.sms, icon: MessageSquareText, fn: onSms },
    onShare && { key: 'share', label: m.share, icon: Share2, fn: onShare },
  ].filter(Boolean) as { key: string; label: string; icon: React.ComponentType<{ className?: string }>; fn: () => void }[];

  return (
    <div className={`grid gap-2 ${items.length === 3 ? 'grid-cols-4' : items.length === 2 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {items.map(({ key, label, icon: Icon, fn }) => (
        <button key={key} type="button" onClick={run(key, fn)} disabled={!!busy}
          className={`${btn} bg-card text-foreground shadow-[0_0_0_1px_hsl(var(--border)/0.7)]`}>
          {busy === key ? <Loader2 className="w-5 h-5 animate-spin" /> : <Icon className="w-5 h-5 text-primary" />}
          {label}
        </button>
      ))}
      <button type="button" onClick={run('pdf', onPdf)} disabled={!!busy}
        className={`${btn} bg-primary text-primary-foreground shadow-sm`}>
        {busy === 'pdf' ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileDown className="w-5 h-5" />}
        {busy === 'pdf' ? m.preparing : m.savePdf}
      </button>
    </div>
  );
}

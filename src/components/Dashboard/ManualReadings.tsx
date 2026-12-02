// Manual soil readings: for farmers without the probe, or with a lab / council
// soil test in hand. Saved readings feed the whole app (Soil, Crops, Mbolea)
// and are also kept in History like a probe analysis.

import React, { useEffect, useState } from 'react';
import { Drawer } from 'vaul';
import { ClipboardPen, Pencil, X } from 'lucide-react';
import { useSensorData, type SoilHealthData } from '../../context/SensorDataContext';
import { soilAnalysisService } from '../../services/soilAnalysisService';
import { useNotification } from '../../hooks/use-notification';
import { fmt, useMboleaT } from '../../i18n/mbolea';

type Key = keyof SoilHealthData;

interface FieldDef { key: Key; label: string; unit: string; min: number; max: number; placeholder: string; required?: boolean }

function useFields() {
  const m = useMboleaT();
  const nutrients: FieldDef[] = [
    { key: 'ph', label: m.ph, unit: '', min: 3, max: 10, placeholder: '6.2', required: true },
    { key: 'nitrogen', label: m.nitrogen, unit: m.mgkg, min: 0, max: 2000, placeholder: '45', required: true },
    { key: 'phosphorus', label: m.phosphorus, unit: m.mgkg, min: 0, max: 2000, placeholder: '20', required: true },
    { key: 'potassium', label: m.potassium, unit: m.mgkg, min: 0, max: 3000, placeholder: '150', required: true },
  ];
  const conditions: FieldDef[] = [
    { key: 'moisture', label: m.manual.moisture, unit: '%', min: 0, max: 100, placeholder: '35' },
    { key: 'temperature', label: m.manual.temperature, unit: '°C', min: -5, max: 60, placeholder: '24' },
    { key: 'conductivity', label: m.manual.conductivity, unit: 'µS/cm', min: 0, max: 20000, placeholder: '250' },
  ];
  return { nutrients, conditions };
}

const parse = (v: string) => (v.trim() === '' ? NaN : parseFloat(v.replace(',', '.')));

/** One row of an inset grouped list: label on the left, value on the right. */
function Row({ f, value, onChange, error }: { f: FieldDef; value: string; onChange: (v: string) => void; error?: boolean }) {
  const id = `manual-${f.key}`;
  return (
    <label htmlFor={id} className="flex items-center gap-3 px-4 min-h-[52px] cursor-text">
      <span className="flex-1 min-w-0 text-[15px]">{f.label}</span>
      <input
        id={id}
        inputMode="decimal"
        enterKeyHint="next"
        value={value}
        placeholder={f.placeholder}
        onChange={(e) => onChange(e.target.value.replace(',', '.').replace(/[^\d.-]/g, ''))}
        aria-invalid={error || undefined}
        className={`w-24 text-right bg-transparent text-[17px] font-semibold tabular focus:outline-none placeholder:text-muted-foreground/40 placeholder:font-normal ${
          error ? 'text-destructive' : ''
        }`}
      />
      <span className="w-12 text-sm text-muted-foreground">{f.unit}</span>
    </label>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="px-4 pb-1.5 text-[13px] font-medium text-muted-foreground">{title}</h3>
      <div className="bg-card rounded-2xl divide-y divide-border/70 overflow-hidden">{children}</div>
      {hint && <p className="px-4 pt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </section>
  );
}

export function ManualReadingSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const m = useMboleaT();
  const { soilHealth, manualReading, applyManualReading } = useSensorData();
  const { showNotification } = useNotification();
  const { nutrients, conditions } = useFields();
  const all = [...nutrients, ...conditions];

  const [name, setName] = useState('');
  const [values, setValues] = useState<Record<Key, string>>({} as Record<Key, string>);
  const [errors, setErrors] = useState<Set<Key>>(new Set());

  // Pre-fill with the last manual reading so updating one value is quick.
  useEffect(() => {
    if (!open) return;
    const src = manualReading?.data;
    setName(manualReading?.name ?? '');
    setValues(Object.fromEntries(all.map((f) => [f.key, src ? String(+src[f.key].toFixed(2)) : ''])) as Record<Key, string>);
    setErrors(new Set());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const save = async () => {
    const bad = new Set<Key>();
    const data = { ...soilHealth };
    for (const f of all) {
      const v = parse(values[f.key] ?? '');
      if (Number.isNaN(v)) {
        if (f.required) bad.add(f.key);
        continue; // optional and blank: keep the last value
      }
      if (v < f.min || v > f.max) { bad.add(f.key); continue; }
      data[f.key] = v;
    }
    setErrors(bad);
    if (bad.size) {
      const first = all.find((f) => bad.has(f.key))!;
      showNotification(first.key === 'ph' ? m.manual.phInvalid : fmt(m.manual.outOfRange, { field: first.label, min: first.min, max: first.max }), 'warning');
      return;
    }

    const label = name.trim() || m.manual.defaultName;
    applyManualReading(data, label);
    onOpenChange(false);
    try {
      await soilAnalysisService.saveAnalysis({
        name: label, timestamp: Date.now(), collectionDuration: 0, readingsCount: 1,
        averageData: data, rawReadings: [{ timestamp: Date.now(), data }],
      } as Parameters<typeof soilAnalysisService.saveAnalysis>[0]);
      showNotification(`${m.manual.saved} ${m.manual.savedToHistory}`, 'success');
    } catch {
      showNotification(m.manual.saved, 'success');
    }
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false} repositionInputs={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Drawer.Content
          className="fixed inset-x-0 bottom-0 z-[60] flex flex-col max-h-[92dvh] rounded-t-[28px] bg-muted dark:bg-background outline-none"
          aria-describedby={undefined}
        >
          <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-muted-foreground/30" />
          <div className="flex items-center justify-between px-4 pt-2 pb-3">
            <Drawer.Close className="press text-[15px] text-primary font-medium px-1 py-2">{m.manual.cancel}</Drawer.Close>
            <Drawer.Title className="text-[17px] font-semibold">{m.manual.title}</Drawer.Title>
            <span className="w-14" />
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-6">
            <p className="text-sm text-muted-foreground px-1">{m.manual.subtitle}</p>

            <Group title={m.manual.name}>
              <label className="flex items-center px-4 min-h-[52px]">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={m.manual.namePlaceholder}
                  maxLength={40}
                  className="flex-1 bg-transparent text-[17px] focus:outline-none placeholder:text-muted-foreground/50"
                />
              </label>
            </Group>

            <Group title={`${m.manual.nutrients} · ${m.manual.required}`}>
              {nutrients.map((f) => (
                <Row key={f.key} f={f} value={values[f.key] ?? ''} error={errors.has(f.key)}
                  onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} />
              ))}
            </Group>

            <Group title={m.manual.conditions} hint={m.manual.optional}>
              {conditions.map((f) => (
                <Row key={f.key} f={f} value={values[f.key] ?? ''} error={errors.has(f.key)}
                  onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} />
              ))}
            </Group>

            <p className="text-xs text-muted-foreground px-1">{m.probeNote}</p>
          </div>

          <div className="px-4 pt-3 border-t border-border/60" style={{ paddingBottom: 'calc(12px + var(--safe-bottom))' }}>
            <button type="button" onClick={save}
              className="press w-full h-[52px] rounded-2xl bg-primary text-primary-foreground text-[17px] font-semibold shadow-sm">
              {m.manual.save}
            </button>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/** Card for the Soil page: shows the reading in use and opens the sheet. */
export function ManualReadingsCard() {
  const m = useMboleaT();
  const { manualReading, clearManualReading, isConnected } = useSensorData();
  const { showNotification } = useNotification();
  const [open, setOpen] = useState(false);
  const r = manualReading;

  const chips = r ? [
    ['pH', r.data.ph.toFixed(1)],
    ['N', r.data.nitrogen.toFixed(0)],
    ['P', r.data.phosphorus.toFixed(0)],
    ['K', r.data.potassium.toFixed(0)],
  ] : [];

  return (
    <section className="bg-card rounded-[24px] p-4 sm:p-5 border border-border/60 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-[12px] bg-primary/15 text-primary flex items-center justify-center flex-shrink-0">
          <ClipboardPen className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{m.manual.title}</h2>
          <p className="text-sm text-muted-foreground mt-0.5">{m.manual.subtitle}</p>
        </div>
      </div>

      {r && (
        <div className="mt-4 rounded-2xl bg-muted/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{r.name}</div>
              <div className="text-xs text-muted-foreground">
                {fmt(m.manual.entered, { date: new Date(r.at).toLocaleDateString() })}
              </div>
            </div>
            {!isConnected && (
              <span className="text-[11px] font-semibold px-2 py-1 rounded-full bg-primary text-primary-foreground">{m.manual.inUse}</span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2 mt-3">
            {chips.map(([k, v]) => (
              <div key={k} className="bg-card rounded-xl py-2 text-center">
                <div className="text-[11px] text-muted-foreground">{k}</div>
                <div className="text-base font-semibold tabular">{v}</div>
              </div>
            ))}
          </div>
          {isConnected && <p className="text-xs text-muted-foreground mt-2">{m.manual.sensorWins}</p>}
        </div>
      )}

      <div className="flex gap-2 mt-4">
        <button type="button" onClick={() => setOpen(true)}
          className="press flex-1 h-11 rounded-2xl bg-primary text-primary-foreground text-[15px] font-semibold flex items-center justify-center gap-2">
          <Pencil className="w-4 h-4" />{r ? m.manual.update : m.manual.add}
        </button>
        {r && (
          <button type="button" aria-label={m.manual.stop} title={m.manual.stop}
            onClick={() => { clearManualReading(); showNotification(m.manual.stopped, 'info'); }}
            className="press h-11 px-4 rounded-2xl bg-muted text-foreground text-[15px] font-medium flex items-center gap-1.5">
            <X className="w-4 h-4" />{m.manual.stop}
          </button>
        )}
      </div>

      <ManualReadingSheet open={open} onOpenChange={setOpen} />
    </section>
  );
}

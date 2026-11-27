import { useCallback, useMemo, useState } from 'react';

import { useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Button,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import { importForecastsCsv, loadFirstLightData, upsertForecast } from '../domain/store';
import type { PrecipType, Schema } from '../model';

export function HourBookPage() {
  const { store, me } = useApp<Schema>();
  const [corridorId, setCorridorId] = useState('');
  const [hourIso, setHourIso] = useState('');
  const [airTempC, setAirTempC] = useState('1.5');
  const [dewPointC, setDewPointC] = useState('-0.5');
  const [precipMmHr, setPrecipMmHr] = useState('0');
  const [precipType, setPrecipType] = useState<PrecipType>('none');
  const [windKmh, setWindKmh] = useState('4');
  const [cloudPct, setCloudPct] = useState('10');
  const [csvText, setCsvText] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => loadFirstLightData(store), [store]);
  const state = useAsync(load, [load]);

  const corridors = state.data?.corridors ?? [];
  const active = corridors.find((c) => c.id === corridorId) ?? corridors[0] ?? null;

  const rows = useMemo(
    () =>
      (state.data?.forecasts ?? [])
        .filter((f) => active && f.corridorId === active.id)
        .sort((a, b) => Date.parse(a.hour) - Date.parse(b.hour))
        .slice(0, 24),
    [state.data, active],
  );

  const handleSaveHour = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    setErr(null);
    setStatus(null);
    setSaving(true);
    try {
      const targetIso = hourIso.trim() || rows[6]?.hour || new Date().toISOString();
      await upsertForecast(store, me, {
        corridorId: active.id,
        hour: new Date(targetIso).toISOString(),
        airTempC: Number(airTempC),
        dewPointC: Number(dewPointC),
        precipMmHr: Number(precipMmHr),
        precipType,
        windKmh: Number(windKmh),
        cloudPct: Math.round(Number(cloudPct)),
      });
      setStatus('Hourly forecast saved.');
      await state.reload();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to save forecast.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportCsv = async () => {
    if (!active) return;
    setErr(null);
    setStatus(null);
    setSaving(true);
    try {
      const res = await importForecastsCsv(store, me, active.id, csvText);
      setStatus(`Imported ${res.imported} hourly forecast rows.`);
      setCsvText('');
      await state.reload();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'CSV import failed.');
    } finally {
      setSaving(false);
    }
  };

  const fillTemplate = () => {
    const base = rows[6]?.hour ?? new Date().toISOString();
    const next = new Date(Date.parse(base) + 3_600_000).toISOString();
    setCsvText(
      `hour,airTempC,dewPointC,precipMmHr,precipType,windKmh,cloudPct\n${base},1.2,-0.5,0,none,3,10\n${next},2.8,0.1,0,none,5,15`,
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hour book"
        actions={
          corridors.length > 0 ? (
            <Select aria-label="Corridor" value={active?.id ?? ''} onChange={(e) => setCorridorId(e.target.value)}>
              {corridors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          ) : null
        }
      />

      <InlineError error={err} />
      {status && <div className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-fg">{status}</div>}

      <DataState state={state} isEmpty={(d) => d.corridors.length === 0}>
        {() =>
          active ? (
            <div className="space-y-6">
              <Section title="Update an hour">
                <form onSubmit={handleSaveHour} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Field label="Hour (ISO UTC)" htmlFor="hb-hour">
                    <Input
                      id="hb-hour"
                      value={hourIso}
                      onChange={(e) => setHourIso(e.target.value)}
                      placeholder={rows[6]?.hour ?? '2026-12-10T06:00:00.000Z'}
                    />
                  </Field>
                  <Field label="Air temp (°C)" htmlFor="hb-air">
                    <Input id="hb-air" type="number" step="0.1" value={airTempC} onChange={(e) => setAirTempC(e.target.value)} />
                  </Field>
                  <Field label="Dew point (°C)" htmlFor="hb-dew">
                    <Input id="hb-dew" type="number" step="0.1" value={dewPointC} onChange={(e) => setDewPointC(e.target.value)} />
                  </Field>
                  <Field label="Precip (mm/h)" htmlFor="hb-precip">
                    <Input id="hb-precip" type="number" step="0.1" value={precipMmHr} onChange={(e) => setPrecipMmHr(e.target.value)} />
                  </Field>
                  <Field label="Precip type" htmlFor="hb-ptype">
                    <Select id="hb-ptype" value={precipType} onChange={(e) => setPrecipType(e.target.value as PrecipType)}>
                      <option value="none">none</option>
                      <option value="rain">rain</option>
                      <option value="snow">snow</option>
                      <option value="freezing-rain">freezing-rain</option>
                      <option value="sleet">sleet</option>
                    </Select>
                  </Field>
                  <Field label="Wind (km/h)" htmlFor="hb-wind">
                    <Input id="hb-wind" type="number" step="0.5" value={windKmh} onChange={(e) => setWindKmh(e.target.value)} />
                  </Field>
                  <Field label="Cloud (%)" htmlFor="hb-cloud">
                    <Input id="hb-cloud" type="number" min="0" max="100" value={cloudPct} onChange={(e) => setCloudPct(e.target.value)} />
                  </Field>
                  <div className="flex items-end">
                    <Button type="submit" disabled={saving}>
                      Save hour
                    </Button>
                  </div>
                </form>
              </Section>

              <Section
                title="CSV import"
                actions={
                  <Button variant="ghost" size="sm" onClick={fillTemplate}>
                    Use template
                  </Button>
                }
              >
                <div className="space-y-3">
                  <TextArea
                    aria-label="Forecast CSV"
                    rows={4}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder="hour,airTempC,dewPointC,precipMmHr,precipType,windKmh,cloudPct"
                  />
                  <Button onClick={handleImportCsv} disabled={saving || !csvText.trim()}>
                    Import CSV
                  </Button>
                </div>
              </Section>

              <Section title="First 24 hours">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Hour (UTC)</Th>
                        <Th numeric>Air °C</Th>
                        <Th numeric>Dew °C</Th>
                        <Th>Precip</Th>
                        <Th numeric>Wind km/h</Th>
                        <Th numeric>Cloud %</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <Tr key={r.id}>
                          <Td className="font-mono text-fg">{r.hour.slice(0, 16).replace('T', ' ')}</Td>
                          <Td numeric>{r.airTempC.toFixed(1)}</Td>
                          <Td numeric>{r.dewPointC.toFixed(1)}</Td>
                          <Td>{r.precipType === 'none' ? 'none' : `${r.precipType} (${r.precipMmHr})`}</Td>
                          <Td numeric>{r.windKmh.toFixed(1)}</Td>
                          <Td numeric>{r.cloudPct}</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            </div>
          ) : null
        }
      </DataState>
    </div>
  );
}

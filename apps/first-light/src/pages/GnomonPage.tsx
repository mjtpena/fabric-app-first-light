import { useCallback, useMemo, useState } from 'react';

import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import { SimpleBarChart } from '@x10/shared/charts';
import {
  Badge,
  DataState,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { evaluateCorridorHours, findBestDeparture, formatHm, solarTimes } from '../domain/rules';
import { loadFirstLightData } from '../domain/store';
import type { Schema } from '../model';

export function GnomonPage() {
  const { store } = useApp<Schema>();
  const [corridorId, setCorridorId] = useState('');

  const load = useCallback(() => loadFirstLightData(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const corridors = state.data?.corridors ?? [];
  const active = corridors.find((c) => c.id === corridorId) ?? corridors[0] ?? null;

  const analysis = useMemo(() => {
    if (!state.data || !active) return null;
    const segs = state.data.segments.filter((s) => s.corridorId === active.id);
    const fcs = state.data.forecasts.filter((f) => f.corridorId === active.id);
    const obs = state.data.observations.filter((o) => o.corridorId === active.id);
    const evals = evaluateCorridorHours(active, segs, fcs, obs);
    const dayStartMs = evals[0]?.hourMs ?? Date.now();
    const rec = findBestDeparture(active, segs, evals, dayStartMs);
    const solar = solarTimes(active.lat, active.lon, new Date(dayStartMs));
    return { rec, solar };
  }, [state.data, active]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gnomon"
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

      <DataState state={state} isEmpty={(d) => d.corridors.length === 0}>
        {() =>
          active && analysis ? (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Model advice" value={analysis.rec.modelKind} />
                <Stat label="Best start" value={analysis.rec.best?.startLabel ?? 'Stay home'} />
                <Stat label="Usual start" value={active.usualStart} />
                <Stat label="Exposure reduction" value={`${analysis.rec.exposureReductionPct}%`} />
                <Stat label="First light" value={formatHm(analysis.solar.sunriseUtcMin ?? 480)} />
              </StatStrip>

              <Section title="Exposure by departure time">
                <SimpleBarChart
                  title="Departure exposure by start time"
                  summary="Mean corridor hazard percentage for each 15-minute candidate departure window."
                  data={analysis.rec.candidates.map((c) => ({
                    name: c.startLabel,
                    exposure: Math.round(c.exposure * 100),
                  }))}
                  xKey="name"
                  series={[{ key: 'exposure', label: 'Mean hazard %' }]}
                  height={240}
                />
              </Section>

              <Section title="Candidate departure windows">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Start</Th>
                        <Th>Arrival</Th>
                        <Th numeric>Mean exposure</Th>
                        <Th numeric>Peak segment hazard</Th>
                        <Th>Call</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {analysis.rec.candidates.map((c) => {
                        const isBest = analysis.rec.best?.startMin === c.startMin;
                        const isUsual = c.startLabel === active.usualStart;
                        return (
                          <Tr key={c.startMin}>
                            <Td className="font-mono font-medium text-fg">{c.startLabel}</Td>
                            <Td className="font-mono text-muted">{c.arrivalLabel}</Td>
                            <Td numeric>{`${Math.round(c.exposure * 100)}%`}</Td>
                            <Td numeric>{`${Math.round(c.peakHazard * 100)}%`}</Td>
                            <Td>
                              {isBest ? (
                                <Badge tone="ok">Best window</Badge>
                              ) : isUsual ? (
                                <Badge tone="warn">Usual</Badge>
                              ) : (
                                <span className="text-xs text-muted">—</span>
                              )}
                            </Td>
                          </Tr>
                        );
                      })}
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

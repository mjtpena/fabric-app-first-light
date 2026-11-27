import { useCallback, useMemo, useState } from 'react';

import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  DataState,
  Field,
  InlineError,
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

import { loadFirstLightData, recordObservation } from '../domain/store';
import type { RoadCondition, Schema } from '../model';

export function WaysidePage() {
  const { store, me } = useApp<Schema>();
  const [corridorId, setCorridorId] = useState('');
  const [segmentId, setSegmentId] = useState('');
  const [condition, setCondition] = useState<RoadCondition>('icy');
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => loadFirstLightData(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const corridors = state.data?.corridors ?? [];
  const active = corridors.find((c) => c.id === corridorId) ?? corridors[0] ?? null;
  const segments = useMemo(
    () => (state.data?.segments ?? []).filter((s) => active && s.corridorId === active.id).sort((a, b) => a.seq - b.seq),
    [state.data, active],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    setErr(null);
    setSaving(true);
    try {
      const firstForecast = (state.data?.forecasts ?? [])
        .filter((f) => f.corridorId === active.id)
        .sort((a, b) => Date.parse(a.hour) - Date.parse(b.hour))[6];
      await recordObservation(store, me, {
        corridorId: active.id,
        segmentId: segmentId || null,
        condition,
        note,
        atIso: firstForecast?.hour ?? new Date().toISOString(),
      });
      setNote('');
      await state.reload();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to record observation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Wayside notes" />
      <InlineError error={err} />

      <DataState state={state} isEmpty={(d) => d.corridors.length === 0}>
        {(data) =>
          active ? (
            <div className="space-y-6">
              <Section title="Log road observation">
                <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field label="Corridor" htmlFor="ws-corridor">
                    <Select
                      id="ws-corridor"
                      aria-label="Corridor"
                      value={active.id}
                      onChange={(e) => {
                        setCorridorId(e.target.value);
                        setSegmentId('');
                      }}
                    >
                      {corridors.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Segment" htmlFor="ws-segment">
                    <Select id="ws-segment" aria-label="Segment" value={segmentId} onChange={(e) => setSegmentId(e.target.value)}>
                      <option value="">All segments</option>
                      {segments.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.seq}. {s.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Condition" htmlFor="ws-condition">
                    <Select
                      id="ws-condition"
                      aria-label="Condition"
                      value={condition}
                      onChange={(e) => setCondition(e.target.value as RoadCondition)}
                    >
                      <option value="icy">icy</option>
                      <option value="frost">frost</option>
                      <option value="snow-covered">snow-covered</option>
                      <option value="wet">wet</option>
                      <option value="dry">dry</option>
                    </Select>
                  </Field>
                  <div className="sm:col-span-3">
                    <Field label="Note (optional, max 200)" htmlFor="ws-note">
                      <TextArea
                        id="ws-note"
                        aria-label="Note"
                        rows={2}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Describe surface patch, gritting status, or visibility"
                      />
                    </Field>
                  </div>
                  <div>
                    <Button type="submit" disabled={saving}>
                      Record observation
                    </Button>
                  </div>
                </form>
              </Section>

              <Section title="Append-only field log">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Time (UTC)</Th>
                        <Th>Corridor</Th>
                        <Th>Segment</Th>
                        <Th>Condition</Th>
                        <Th>Note</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {[...data.observations]
                        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
                        .map((o) => {
                          const c = corridors.find((x) => x.id === o.corridorId);
                          const s = data.segments.find((x) => x.id === o.segmentId);
                          return (
                            <Tr key={o.id}>
                              <Td className="font-mono text-xs text-muted">{o.at.slice(0, 16).replace('T', ' ')}</Td>
                              <Td className="font-medium text-fg">{c?.name ?? o.corridorId}</Td>
                              <Td>{s?.name ?? 'All segments'}</Td>
                              <Td>
                                <Badge tone={o.condition === 'icy' ? 'bad' : o.condition === 'frost' ? 'warn' : 'ok'}>
                                  {o.condition}
                                </Badge>
                              </Td>
                              <Td className="text-muted">{o.note ?? '—'}</Td>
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

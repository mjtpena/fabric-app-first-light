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

import { evaluateCorridorHours, findBestDeparture } from '../domain/rules';
import { issueAdvisory, loadFirstLightData } from '../domain/store';
import type { AdvisoryKind, Schema } from '../model';

export function NoticeBoardPage() {
  const { store, me } = useApp<Schema>();
  const [corridorId, setCorridorId] = useState('');
  const [kind, setKind] = useState<AdvisoryKind>('leave-late');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => loadFirstLightData(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const corridors = state.data?.corridors ?? [];
  const active = corridors.find((c) => c.id === corridorId) ?? corridors[0] ?? null;

  const modelInfo = useMemo(() => {
    if (!state.data || !active) return null;
    const segs = state.data.segments.filter((s) => s.corridorId === active.id);
    const fcs = state.data.forecasts.filter((f) => f.corridorId === active.id);
    const obs = state.data.observations.filter((o) => o.corridorId === active.id);
    const evals = evaluateCorridorHours(active, segs, fcs, obs);
    const dayStartMs = evals[0]?.hourMs ?? Date.now();
    const rec = findBestDeparture(active, segs, evals, dayStartMs);
    return { dayIso: new Date(dayStartMs).toISOString(), rec };
  }, [state.data, active]);

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !modelInfo) return;
    setErr(null);
    setSaving(true);
    try {
      await issueAdvisory(store, me, {
        corridorId: active.id,
        dayIso: modelInfo.dayIso,
        kind,
        modelKind: modelInfo.rec.modelKind,
        windowStart: null,
        windowEnd: null,
        reason,
      });
      setReason('');
      await state.reload();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to issue advisory.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Notice board" />
      <InlineError error={err} />

      <DataState state={state} isEmpty={(d) => d.corridors.length === 0}>
        {(data) =>
          active && modelInfo ? (
            <div className="space-y-6">
              <Section title="Issue corridor advisory">
                <form onSubmit={handleIssue} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field label="Corridor" htmlFor="nb-corridor">
                    <Select id="nb-corridor" aria-label="Corridor" value={active.id} onChange={(e) => setCorridorId(e.target.value)}>
                      {corridors.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Model recommendation" htmlFor="nb-model">
                    <div id="nb-model" className="flex h-9 items-center">
                      <Badge tone={modelInfo.rec.modelKind === 'normal' ? 'ok' : 'warn'}>
                        {modelInfo.rec.modelKind}
                        {modelInfo.rec.best ? ` (${modelInfo.rec.best.startLabel})` : ''}
                      </Badge>
                    </div>
                  </Field>
                  <Field label="Issued call" htmlFor="nb-kind">
                    <Select
                      id="nb-kind"
                      aria-label="Issued call"
                      value={kind}
                      onChange={(e) => setKind(e.target.value as AdvisoryKind)}
                    >
                      <option value="normal">normal</option>
                      <option value="leave-early">leave-early</option>
                      <option value="leave-late">leave-late</option>
                      <option value="stay-home">stay-home</option>
                    </Select>
                  </Field>
                  <div className="sm:col-span-3">
                    <Field label="Reason (30+ chars required when overriding model)" htmlFor="nb-reason">
                      <TextArea
                        id="nb-reason"
                        aria-label="Advisory reason"
                        rows={2}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Explain the operational basis for this advisory"
                      />
                    </Field>
                  </div>
                  <div>
                    <Button type="submit" disabled={saving || !me.isAdmin}>
                      {me.isAdmin ? 'Issue advisory' : 'Duty manager only'}
                    </Button>
                  </div>
                </form>
              </Section>

              <Section title="Issued advisories (append-only)">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Corridor</Th>
                        <Th>Model</Th>
                        <Th>Call</Th>
                        <Th>Reason</Th>
                        <Th>Issued (UTC)</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {[...data.advisories]
                        .sort((a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt))
                        .map((a) => {
                          const c = corridors.find((x) => x.id === a.corridorId);
                          const override = a.kind !== a.modelKind;
                          return (
                            <Tr key={a.id}>
                              <Td className="font-medium text-fg">{c?.name ?? a.corridorId}</Td>
                              <Td>
                                <Badge tone="neutral">{a.modelKind}</Badge>
                              </Td>
                              <Td>
                                <Badge tone={override ? 'warn' : 'ok'}>{a.kind}</Badge>
                              </Td>
                              <Td className="text-muted">{a.reason}</Td>
                              <Td className="font-mono text-xs text-muted">{a.issuedAt.slice(0, 16).replace('T', ' ')}</Td>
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

import { entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type SegmentKind = 'bridge' | 'hill' | 'shaded-cutting' | 'open-road' | 'tunnel-portal';
export type SegmentExposure = 'exposed' | 'partial' | 'shaded';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
  exclude: ['createdBy'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
})
export class Segment {
  @uuid() id!: string;
  @uuid() corridorId!: string;
  @int() seq!: number;
  @text({ min: 3, max: 60 }) name!: string;
  @set('bridge', 'hill', 'shaded-cutting', 'open-road', 'tunnel-portal') kind!: SegmentKind;
  @set('exposed', 'partial', 'shaded') exposure!: SegmentExposure;
  @int() elevationM!: number;
  @text({ min: 1, max: 255 }) createdBy!: string;
}

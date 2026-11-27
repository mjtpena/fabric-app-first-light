import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type RoadCondition = 'dry' | 'wet' | 'frost' | 'icy' | 'snow-covered';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
})
export class Observation {
  @uuid() id!: string;
  @uuid() corridorId!: string;
  @uuid({ optional: true }) segmentId?: string;
  @date() at!: Date;
  @set('dry', 'wet', 'frost', 'icy', 'snow-covered') condition!: RoadCondition;
  @text({ max: 200, optional: true }) note?: string;
  @text({ min: 1, max: 255 }) createdBy!: string;
}

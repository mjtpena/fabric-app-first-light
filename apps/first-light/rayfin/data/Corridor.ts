import { decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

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
export class Corridor {
  @uuid() id!: string;
  @text({ min: 3, max: 80 }) name!: string;
  @text({ min: 1, max: 40 }) region!: string;
  @decimal() lat!: number;
  @decimal() lon!: number;
  @int() stationElevM!: number;
  @text({ min: 4, max: 5 }) usualStart!: string;
  @int() commuteMin!: number;
  @text({ min: 4, max: 5 }) latestArrival!: string;
  @text({ min: 1, max: 255 }) createdBy!: string;
}

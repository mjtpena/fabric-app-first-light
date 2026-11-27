import { date, decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type PrecipType = 'none' | 'rain' | 'snow' | 'freezing-rain' | 'sleet';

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
export class HourForecast {
  @uuid() id!: string;
  @uuid() corridorId!: string;
  @date() hour!: Date;
  @decimal() airTempC!: number;
  @decimal() dewPointC!: number;
  @decimal() precipMmHr!: number;
  @set('none', 'rain', 'snow', 'freezing-rain', 'sleet') precipType!: PrecipType;
  @decimal() windKmh!: number;
  @int() cloudPct!: number;
  @text({ min: 1, max: 255 }) createdBy!: string;
}

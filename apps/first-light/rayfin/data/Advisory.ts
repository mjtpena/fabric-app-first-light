import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type AdvisoryKind = 'normal' | 'leave-early' | 'leave-late' | 'stay-home';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.issuedBy),
})
export class Advisory {
  @uuid() id!: string;
  @uuid() corridorId!: string;
  @date() day!: Date;
  @set('normal', 'leave-early', 'leave-late', 'stay-home') kind!: AdvisoryKind;
  @date({ optional: true }) windowStart?: Date;
  @date({ optional: true }) windowEnd?: Date;
  @text({ min: 1, max: 400 }) reason!: string;
  @set('normal', 'leave-early', 'leave-late', 'stay-home') modelKind!: AdvisoryKind;
  @text({ min: 1, max: 255 }) issuedBy!: string;
  @date() issuedAt!: Date;
}

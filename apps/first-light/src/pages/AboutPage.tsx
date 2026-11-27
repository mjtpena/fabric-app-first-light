import { Callout, PageHeader, Section } from '@x10/shared/ui';

import { CONFIG } from '../domain/config';

export function AboutPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="About First Light" />

      <Section title="What it does">
        <p className="text-sm text-muted">
          First Light estimates road-surface temperature (not air temperature) for every segment of a site commute
          corridor by the hour, applies transparent frost and ice rules, and identifies the lowest-hazard departure
          window. Duty managers issue advisories (normal, leave-early, leave-late, stay-home) with reasoned overrides
          and an append-only revision trail. It scores corridor segments and hours, never commuters.
        </p>
      </Section>

      <Section title="Model rules and thresholds">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
          <li>
            <strong>Solar geometry:</strong> NOAA sunrise equation from corridor latitude, longitude, and UTC date.
          </li>
          <li>
            <strong>Surface temperature:</strong> Night radiative cooling up to −{CONFIG.radMaxC} °C scaled by clear sky
            and wind; daytime solar gain up to +{CONFIG.solMaxC} °C scaled by exposure (exposed 1.0, partial 0.6, shaded
            0.2); segment offsets (bridge −1.5 °C, shaded cutting / tunnel portal −0.5 °C); lapse rate{' '}
            {CONFIG.lapseRateCPerM} °C/m.
          </li>
          <li>
            <strong>Friction & hazard:</strong> dry μ=0.80, wet 0.50, frost/snow 0.25, ice 0.12; hazard r = 1 − μ/0.8.
            Corridor hazard = 75% max segment + 25% mean.
          </li>
          <li>
            <strong>Field reports:</strong> An icy observation within {CONFIG.icyObservationLookbackHours} hours lifts
            that segment (or all segments) to hazard ≥ {Math.round(CONFIG.icyObservationMinHazard * 100)}% for{' '}
            {CONFIG.icyObservationLiftHours} hours.
          </li>
          <li>
            <strong>Overrides & lock:</strong> Deviating from the model requires a {CONFIG.overrideReasonMinChars}+
            character reason. Advisories lock at 04:30 corridor time; later changes append a revised row.
          </li>
        </ul>
      </Section>

      <Callout tone="info" title="Operational notice">
        First Light supports commute-window planning and transparent advisory logging; it is not an official
        meteorological warning or road-safety certification.
      </Callout>
    </div>
  );
}

import { Advisory } from './Advisory.js';
import { AppMarker } from './AppMarker.js';
import { Corridor } from './Corridor.js';
import { HourForecast } from './HourForecast.js';
import { Observation } from './Observation.js';
import { Person } from './Person.js';
import { Segment } from './Segment.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Corridor: Corridor;
  Segment: Segment;
  HourForecast: HourForecast;
  Advisory: Advisory;
  Observation: Observation;
};

export const schema = [Person, AppMarker, Corridor, Segment, HourForecast, Advisory, Observation];

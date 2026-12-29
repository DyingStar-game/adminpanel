import { z } from 'zod';

const values = z.array(z.number());

/**
 * The weather of a body on a grid of the panel's own latitudes and longitudes (ADR 0018): row by
 * row from north to south, each from −180 to 180, values at the middle of their cell.
 */
export const WeatherGridSchema = z.object({
  columns: z.number().int().positive(),
  rows: z.number().int().positive(),
  /** Metres per second, blowing towards the east and the north. */
  windEast: values,
  windNorth: values,
  /** Degrees Celsius. */
  temperature: values,
  /** How much dust hides: 0 clear, 1 hazy, 5 a storm. */
  dust: values,
  /** Millimetres per hour. */
  rain: values,
});
export type WeatherGrid = z.infer<typeof WeatherGridSchema>;

export const WeatherSystemSchema = z.object({
  id: z.string(),
  kind: z.enum(['depression', 'anticyclone', 'dust_storm', 'rain_front']),
  lat: z.number(),
  lon: z.number(),
  /** Metres from its middle to where it fades. */
  radius: z.number(),
});
export type WeatherSystem = z.infer<typeof WeatherSystemSchema>;

/** A wall of dust on its way: its front moves in a straight line, nothing else is told. */
export const DustWallSchema = z.object({
  id: z.string(),
  /** The middle of its front when it was born. */
  lat: z.number(),
  lon: z.number(),
  /** Its way, a unit vector. */
  east: z.number(),
  north: z.number(),
  /** Metres per second, and metres. */
  speed: z.number(),
  length: z.number(),
  height: z.number(),
  /** Seconds since the epoch, on the game's clock. */
  bornAt: z.number(),
  diesAt: z.number(),
});
export type DustWall = z.infer<typeof DustWallSchema>;

/** `GET /api/weather/:uuid`. */
export const WeatherSchema = z.object({
  /** Seconds since the epoch, on the server's clock. */
  at: z.number(),
  /** Null for a body without air, or that the weather service does not know. */
  grid: WeatherGridSchema.nullable(),
  /** Empty when the service runs its full model of the air: its storms are in the grid alone. */
  systems: z.array(WeatherSystemSchema),
  walls: z.array(DustWallSchema),
});
export type Weather = z.infer<typeof WeatherSchema>;

/** `POST /api/weather/:uuid/dust-walls`: calls a wall of dust on a village. */
export const CallDustWallSchema = z.object({ village: z.string().min(1) });
/** The wall called, and when its front reaches the village (seconds since the epoch). */
export const DustWallCalledSchema = z.object({ wall: DustWallSchema, reachesAt: z.number() });
export type DustWallCalled = z.infer<typeof DustWallCalledSchema>;

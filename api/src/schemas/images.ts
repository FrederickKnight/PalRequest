import { z } from 'zod'

/** Element icons palsphere serves, by the lowercased element names of the catalog. */
export const elements = [
  'dark',
  'dragon',
  'earth',
  'electricity',
  'fire',
  'ice',
  'leaf',
  'normal',
  'water',
] as const

export type Element = (typeof elements)[number]

/** `GET /img/pals/:codename`: a lowercased catalog codename. */
export const palImageParams = z.object({ codename: z.string().regex(/^[a-z0-9_]+$/) })

/** `GET /img/elements/:element`: one of the catalog elements. */
export const elementImageParams = z.object({ element: z.enum(elements) })

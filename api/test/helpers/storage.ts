import { createDb } from '../../src/db/client'
import { pals } from '../../src/models'
import { testEnv } from '../env'

/** Empties the `pals` table and the image bucket, then adds one catalog Pal per codename. */
export async function resetStorage(...codenames: string[]) {
  // Las peticiones apuntan a pals (clave foránea): se borran antes.
  await testEnv.DB.batch([
    testEnv.DB.prepare('DELETE FROM request_passives'),
    testEnv.DB.prepare('DELETE FROM requests'),
    testEnv.DB.prepare('DELETE FROM pals'),
  ])
  const { objects } = await testEnv.IMAGES.list()
  await Promise.all(objects.map((object) => testEnv.IMAGES.delete(object.key)))
  for (const codename of codenames) {
    await createDb(testEnv.DB)
      .insert(pals)
      .values({
        codename,
        slug: codename,
        name: codename,
        paldeckNo: '1',
        element1: 'leaf',
        element2: null,
        combiRank: 1,
        innatePassiveIds: [],
        dataVersion: 'rev-1',
        updatedAt: new Date(0),
      })
  }
}

/** Bytes of a response or stored body, to compare images. */
export async function bytesOf(body: ReadableStream | ArrayBuffer | Response): Promise<number[]> {
  const res = body instanceof Response ? body : new Response(body)
  return [...new Uint8Array(await res.arrayBuffer())]
}

/** A response shaped like palsphere's for an image. */
export function imageResponse(bytes: number[], contentType: string): Response {
  return new Response(new Uint8Array(bytes), { headers: { 'content-type': contentType } })
}

import { v7 } from 'uuid'

/** New entity ID: a UUIDv7, so IDs sort by creation time. */
export function newId(): string {
  return v7()
}

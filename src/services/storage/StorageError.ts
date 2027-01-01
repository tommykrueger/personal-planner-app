export type StorageErrorCode =
  | 'unavailable'
  | 'quota-exceeded'
  | 'invalid-json'
  | 'invalid-data'
  | 'serialization'
  | 'unsupported-version'
  | 'not-initialized'

export class StorageError extends Error {
  readonly code: StorageErrorCode
  readonly key: string | undefined

  constructor(code: StorageErrorCode, message: string, key?: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'StorageError'
    this.code = code
    this.key = key
  }
}

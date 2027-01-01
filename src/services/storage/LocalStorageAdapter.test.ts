import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LocalStorageAdapter } from './LocalStorageAdapter'
import { StorageError } from './StorageError'

describe('LocalStorageAdapter', () => {
  let values: Map<string, string>
  let storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  let adapter: LocalStorageAdapter

  beforeEach(() => {
    values = new Map()
    storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => { values.set(key, value) },
      removeItem: (key) => { values.delete(key) },
    }
    vi.stubGlobal('window', { localStorage: storage })
    adapter = new LocalStorageAdapter()
  })

  afterEach(() => vi.unstubAllGlobals())

  it('speichert und lädt JSON und unterscheidet fehlende Schlüssel', () => {
    const data = { text: 'Test', values: [1, 2] }
    adapter.set('test', data)
    expect(values.get('test')).toBe(JSON.stringify(data))
    expect(adapter.get('test')).toEqual(data)
    expect(adapter.get('missing')).toBeNull()
  })

  it('löscht nur den angegebenen Schlüssel', () => {
    adapter.set('one', 1)
    adapter.set('two', 2)
    adapter.remove('one')
    expect(adapter.get('one')).toBeNull()
    expect(adapter.get('two')).toBe(2)
  })

  it('meldet ungültiges JSON und gespeichertes null ohne Änderung', () => {
    values.set('bad', '{')
    values.set('null', 'null')
    expect(() => adapter.get('bad')).toThrowError(expect.objectContaining({ code: 'invalid-json' }))
    expect(() => adapter.get('null')).toThrowError(expect.objectContaining({ code: 'invalid-data' }))
    expect(values.get('bad')).toBe('{')
    expect(values.get('null')).toBe('null')
  })

  it('meldet nicht verfügbaren LocalStorage beim Lesen, Schreiben und Löschen', () => {
    vi.stubGlobal('window', {
      get localStorage(): never { throw new Error('blocked') },
    })
    for (const operation of [
      () => adapter.get('key'),
      () => adapter.set('key', 1),
      () => adapter.remove('key'),
    ]) {
      expect(operation).toThrowError(expect.objectContaining({ code: 'unavailable' }))
    }
  })

  it('meldet ein überschrittenes Speicherlimit und verändert bestehende Daten nicht', () => {
    values.set('key', '"original"')
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(() => adapter.set('key', 'new')).toThrowError(expect.objectContaining({ code: 'quota-exceeded' }))
    expect(values.get('key')).toBe('"original"')
  })

  it('meldet nicht serialisierbare Werte', () => {
    const circular: { self?: unknown } = {}
    circular.self = circular
    expect(() => adapter.set('key', circular)).toThrowError(StorageError)
    expect(() => adapter.set('key', undefined)).toThrowError(expect.objectContaining({ code: 'serialization' }))
    expect(values.has('key')).toBe(false)
  })
})

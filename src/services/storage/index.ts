import { LocalStorageAdapter } from './LocalStorageAdapter'
import { StorageService } from './StorageService'

export const storageService = new StorageService(new LocalStorageAdapter())

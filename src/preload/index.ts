import { contextBridge } from 'electron'

contextBridge.exposeInMainWorld('jyotish', { version: '0.1.0' })

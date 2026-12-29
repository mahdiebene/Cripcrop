// A track chosen by the player stays on this device, separate from portable saves.
export class Music {
  player = new Audio()
  enabled = false
  constructor() {
    this.player.loop = true
    this.player.volume = 0.24
    this.store()
      .then((blob) => {
        if (blob) this.assign(blob)
      })
      .catch(() => {})
  }
  async store(track?: File): Promise<Blob | undefined> {
    return new Promise((resolve, reject) => {
      const db = indexedDB.open('cripcrop-audio', 1)
      db.onupgradeneeded = () => db.result.createObjectStore('library')
      db.onerror = () => reject(db.error)
      db.onsuccess = () => {
        const tx = db.result.transaction(
          'library',
          track ? 'readwrite' : 'readonly',
        )
        const store = tx.objectStore('library')
        const req = track ? store.put(track, 'song') : store.get('song')
        tx.oncomplete = () => {
          db.result.close()
          resolve(track || (req.result as Blob))
        }
        tx.onabort = () => reject(tx.error)
      }
    })
  }
  assign(track: Blob) {
    if (this.player.src) URL.revokeObjectURL(this.player.src)
    this.player.src = URL.createObjectURL(track)
  }
  pick() {
    let input = document.createElement('input')
    input.type = 'file'
    input.accept = 'audio/*'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      this.assign(file)
      try {
        await this.player.play()
        this.enabled = true
        await this.store(file)
      } catch {
        alert('Cannot play or store this file on this device.')
      }
    }
    input.click()
  }
  resume() {
    if (this.enabled && this.player.src) this.player.play().catch(() => {})
  }
}

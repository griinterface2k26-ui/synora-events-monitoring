import { createContext, useContext, useEffect, useState } from 'react'
import { DEFAULT_SETTINGS } from '../utils/constants'
import { subscribeSettings } from '../services/settingsService'

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  loading: true,
})

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = subscribeSettings(
      (data) => {
        setSettings(data)
        setLoading(false)
        if (data?.eventTitle) {
          document.title = `SYNORA – ${data.eventTitle}`
        }
      },
      () => {
        setLoading(false)
      }
    )
    return () => unsub()
  }, [])

  return (
    <SettingsContext.Provider value={{ settings, loading }}>
      {children}
    </SettingsContext.Provider>
  )
}

export function useSettings() {
  return useContext(SettingsContext)
}


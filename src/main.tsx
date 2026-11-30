import { createRoot } from 'react-dom/client'
import '@fontsource-variable/chivo'
import '@fontsource-variable/chivo-mono'
import './styles.css'
import { App } from './App.tsx'
createRoot(document.getElementById('root')!).render(<App />)

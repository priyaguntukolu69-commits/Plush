import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import '@fontsource/bagel-fat-one/latin-400.css'
import '@fontsource/figtree/latin-400.css'
import '@fontsource/figtree/latin-600.css'
import '@fontsource/figtree/latin-800.css'
import './styles.css'

createRoot(document.getElementById('root')).render(<App />)

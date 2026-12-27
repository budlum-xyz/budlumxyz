import { createRoot } from 'react-dom/client';
import '@fontsource/bricolage-grotesque/400.css';
import '@fontsource/bricolage-grotesque/500.css';
import './look/look.css';
import './look/parts.css';
import './app.css';
import { App } from './App.tsx';

const place = document.getElementById('page'); if (place) createRoot(place).render(<App />);

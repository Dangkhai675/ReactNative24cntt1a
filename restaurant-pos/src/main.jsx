import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

try {
  if (localStorage.getItem('restaurant-pos:reduce-motion') === 'true') {
    document.documentElement.classList.add('reduce-motion');
  }
} catch (error) {
  console.warn('Could not load motion preference.', error);
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
      .catch(error => console.error('Không đăng ký được service worker:', error));
  });
}

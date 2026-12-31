import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import '@fontsource-variable/inter';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>);

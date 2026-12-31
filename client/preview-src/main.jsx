// Entry point of the no-install preview: same pages as the website, with a stand-in for the server.
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import '@fontsource-variable/inter';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import { installFakeServer } from './fake-server.js';
import App from '../src/App.jsx';

installFakeServer();
createRoot(document.getElementById('root')).render(<MemoryRouter><App /></MemoryRouter>);

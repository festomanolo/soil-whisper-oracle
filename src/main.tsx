import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import './index.css'
import { databaseService } from './services/database';
import { initSystemBars } from './lib/systemBars';

initSystemBars();

// Initialize database as early as possible
(async () => {
  try {
    console.log('Initializing database from main.tsx...');
    await databaseService.initialize();
    console.log('Database initialized successfully from main.tsx');
  } catch (error) {
    console.error('Failed to initialize database from main.tsx:', error);
  }
})();

createRoot(document.getElementById("root")!).render(<App />);

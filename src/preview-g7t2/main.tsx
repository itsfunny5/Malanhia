import { createRoot } from 'react-dom/client';
import '../index.css';
import PreviewApp from './PreviewApp';

const rootEl = document.getElementById('preview-root');
if (rootEl) {
  createRoot(rootEl).render(<PreviewApp />);
}

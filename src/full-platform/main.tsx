import React from 'react';
import ReactDOM from 'react-dom/client';
import 'katex/dist/katex.min.css';
import '../index.css';
import { FullPlatformApp } from './FullPlatformApp';

const rootEl = document.getElementById('full-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <FullPlatformApp />
    </React.StrictMode>
  );
}

import './styles/reset.css';
import './styles/theme.css';
import './styles/main.css';

import { mountApp } from './app/app.js';

const root = document.getElementById('app');
mountApp(root);

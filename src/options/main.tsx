import { render } from 'preact';
import '../styles/fonts.css';
import '../styles/tokens.css';
import '../styles/tokens-dark.css';
import '../styles/base.css';
import './options.css';
import { App } from './App.tsx';

const root = document.getElementById('app');
if (!root) throw new Error('Pluck: #app is missing from options.html');
render(<App />, root);

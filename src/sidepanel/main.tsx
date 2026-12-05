import { render } from 'preact';
import '../styles/fonts.css';
import '../styles/tokens.css';
import '../styles/tokens-dark.css';
import '../styles/base.css';
import { App } from './App';

const root = document.getElementById('app');
if (!root) throw new Error('Pluck: #app is missing from sidepanel.html');
render(<App />, root);

import { render } from 'preact';
import { App } from './ui.jsx';

render(<App canvas={document.getElementById('stage')} />, document.getElementById('app'));

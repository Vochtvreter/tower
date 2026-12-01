import { render } from 'preact';
import '@fontsource/jersey-10/400.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import './styles.css';
import './heroes.css';
import './enemies.css';
import { App } from './ui/App';
import { startLoop } from './store';

render(<App />, document.getElementById('app')!);
startLoop();

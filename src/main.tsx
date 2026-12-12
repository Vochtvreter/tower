/** Entry point: paints the scenery, renders `App` and starts the game loop. */

import { render } from 'preact';
import '@fontsource/jersey-10/400.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import './styles.css';
import { App } from './ui/App';
import { startLoop } from './store';
import { installScenery } from './ui/scenery/install';
import { hideParts } from './render/flags';

// The game fits itself to the window: a pinch (iOS Safari, which ignores the viewport's maximum-scale) only hides its edges.
document.addEventListener('gesturestart', (e) => e.preventDefault());
installScenery();
hideParts();
render(<App />, document.getElementById('app')!);
startLoop();

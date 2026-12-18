/** Entry point: paints the scenery, renders `App` and starts the game loop. */

import { render } from 'preact';
import '@fontsource/jersey-10/400.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import './styles.css';
import './graphics-refinement.css';
import { applyGraphicsMode, onGraphicsChange } from './graphics';
import { App } from './ui/App';
import { notify, startLoop } from './store';
import { hideParts } from './render/flags';

// The game fits itself to the window: a pinch (iOS Safari, which ignores the viewport's maximum-scale) only hides its edges.
document.addEventListener('gesturestart', (e) => e.preventDefault());
applyGraphicsMode(new URLSearchParams(location.search).get('graphics') === 'original' ? 'original' : 'refined');
onGraphicsChange(notify);
hideParts();
render(<App />, document.getElementById('app')!);
startLoop();

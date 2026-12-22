/** Entry point: paints the scenery, renders `App` and starts the game loop. */

import { render } from 'preact';
import '@fontsource/jersey-10/400.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import './styles.css';
import './graphics-refinement.css';
import { applyGraphicsMode, graphicsModeOf, onGraphicsChange } from './graphics';
import { App } from './ui/App';
import { notify, settings, startLoop } from './store';
import { hideParts } from './render/flags';
import { forgetText } from './render/fx';

// The game fits itself to the window: a pinch (iOS Safari, which ignores the viewport's maximum-scale) only hides its edges.
document.addEventListener('gesturestart', (e) => e.preventDefault());
// The player's Graphics setting; `?graphics=classic` (or `original`) shows the classic art for this visit only.
const asked = new URLSearchParams(location.search).get('graphics');
applyGraphicsMode(asked === 'classic' || asked === 'original' ? 'original' : asked === 'enhanced' ? 'refined' : graphicsModeOf(settings.graphics));
onGraphicsChange(notify);
document.fonts?.addEventListener('loadingdone', forgetText);
hideParts();
render(<App />, document.getElementById('app')!);
startLoop();

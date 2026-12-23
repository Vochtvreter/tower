/** Entry point: paints the scenery, renders `App` and starts the game loop. */

import { render } from 'preact';
import '@fontsource/jersey-10/400.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import './styles.css';
import './graphics-refinement.css';
import { applyGraphicsMode, graphicsModeOf, loadBloodTowers, loadTowerSelectionGraphics, onGraphicsChange } from './graphics';
import { App } from './ui/App';
import { bloodMoon } from './game/sim';
import { broughtBack, keepFirst, keepWorker } from './startWorker';
import { game, notify, settings, startLoop } from './store';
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
if (broughtBack()) void keepFirst().then(notify);
render(<App />, document.getElementById('app')!);
startLoop();
// The Towers screen's painted towers come once the game stands: asked for only as the screen opened, they came after its
// first frames, which showed the plain shapes. The blood towers' only once their moon has risen.
setTimeout(() => {
  loadTowerSelectionGraphics();
  if (game.save.classId && bloodMoon(game)) loadBloodTowers();
  void keepWorker();
}, 3000);

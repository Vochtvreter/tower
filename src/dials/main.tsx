/** Entry point of the dials page (`dials.html`): every tuning dial and the figures they make, apart from the game and its save. */

import { render } from 'preact';
import './dials.css';
import { DialsPage } from './DialsPage';

render(<DialsPage />, document.getElementById('app')!);

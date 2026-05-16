import { createMap } from './map';
import './styles.css';

const map = createMap('map');
map.on('load', () => {
  console.log('map loaded');
});

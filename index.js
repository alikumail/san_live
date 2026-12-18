import { AppRegistry, useWindowDimensions, View } from 'react-native';
import { name as appName } from './app.json';

let App = null;

/**
 * The screen size is 0 x 0 until the TV reports it. The app's screens size
 * everything from it (src/scale.ts), so they are only loaded once it is known.
 */
function Root() {
  const { width, height } = useWindowDimensions();
  if (width === 0 || height === 0) {
    return <View style={{ flex: 1, backgroundColor: '#0B1220' }} />;
  }
  if (!App) {
    App = require('./src/App').default;
  }
  return <App />;
}

AppRegistry.registerComponent(appName, () => Root);

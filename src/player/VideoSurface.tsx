import { KeplerVideoSurfaceView } from '@amazon-devices/react-native-w3cmedia';
import { useSyncExternalStore } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { livePlayer } from './LivePlayer';

/** Where the shared live player draws its picture. Mount only one at a time. */
export function VideoSurface({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <KeplerVideoSurfaceView
      style={style}
      onSurfaceViewCreated={(handle: string) => livePlayer.attachSurface(handle)}
      onSurfaceViewDestroyed={(handle: string) => livePlayer.detachSurface(handle)}
    />
  );
}

export function useLivePlayerState() {
  return useSyncExternalStore(livePlayer.subscribe, livePlayer.getState);
}

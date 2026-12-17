import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import RestaurantApp from './src/restaurant_mobile/RestaurantApp';

const App = () => {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <RestaurantApp />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

export default App;

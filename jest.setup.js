// Mock AsyncStorage with an in-memory map for realistic storage & corruption tests
const mockStore = new Map();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async key => (mockStore.has(key) ? mockStore.get(key) : null)),
    setItem: jest.fn(async (key, value) => {
      mockStore.set(key, String(value));
    }),
    removeItem: jest.fn(async key => {
      mockStore.delete(key);
    }),
    clear: jest.fn(async () => {
      mockStore.clear();
    }),
    __store: mockStore,
  },
}));

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
}));

jest.mock('expo-auth-session', () => ({
  makeRedirectUri: jest.fn(({ scheme, path }) => `${scheme}://${path}`),
}));

jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn(async () => ({ type: 'cancel' })),
}));

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: View,
    Svg: View,
    Path: View,
  };
});

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  const Icon = ({ name }) => React.createElement(Text, null, name);
  return {
    Ionicons: Icon,
    MaterialCommunityIcons: Icon,
  };
});

const mockSecureStore = new Map();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async key => (mockSecureStore.has(key) ? mockSecureStore.get(key) : null)),
  setItemAsync: jest.fn(async (key, val) => {
    mockSecureStore.set(key, String(val));
  }),
  deleteItemAsync: jest.fn(async key => {
    mockSecureStore.delete(key);
  }),
}));

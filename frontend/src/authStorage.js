import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'vayroAuthToken';
const THEME_KEY = 'vayroThemeMode';

export function loadAuthToken() {
  return Platform.OS === 'web' ? AsyncStorage.getItem(TOKEN_KEY) : SecureStore.getItemAsync(TOKEN_KEY);
}

export function saveAuthToken(token) {
  return Platform.OS === 'web'
    ? AsyncStorage.setItem(TOKEN_KEY, token)
    : SecureStore.setItemAsync(TOKEN_KEY, token);
}

export function removeAuthToken() {
  return Platform.OS === 'web'
    ? AsyncStorage.removeItem(TOKEN_KEY)
    : SecureStore.deleteItemAsync(TOKEN_KEY);
}

export function loadThemeMode() {
  return Platform.OS === 'web' ? AsyncStorage.getItem(THEME_KEY) : SecureStore.getItemAsync(THEME_KEY);
}

export function saveThemeMode(mode) {
  const value = mode === 'dark' ? 'dark' : 'light';
  return Platform.OS === 'web'
    ? AsyncStorage.setItem(THEME_KEY, value)
    : SecureStore.setItemAsync(THEME_KEY, value);
}

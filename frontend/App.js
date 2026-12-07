import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import BookingsScreen from './src/screens/BookingsScreen';
import MarketScreen from './src/screens/MarketScreen';
import OpportunitiesScreen from './src/screens/OpportunitiesScreen';
import EventsScreen from './src/screens/EventsScreen';
import ChatScreen from './src/screens/ChatScreen';
import HomeScreen from './src/screens/HomeScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SearchScreen from './src/screens/SearchScreen';
import ServicesScreen from './src/screens/ServicesScreen';
import TransactionsScreen from './src/screens/TransactionsScreen';
import AuthScreen from './src/screens/AuthScreen';
import { getCurrentAccount, logoutAccount, setAuthToken, updateAccountProfile } from './src/api';
import { loadAuthToken, loadThemeMode, removeAuthToken, saveAuthToken, saveThemeMode } from './src/authStorage';
import { applyColorMode, colors } from './src/theme';

const tabs = [
  { key: 'Home', icon: '⌂' }, { key: 'Search', icon: '⌕' },
  { key: 'Bookings', icon: '▣' }, { key: 'Profile', icon: '◉' }
];

function toAppProfile(account) {
  return { ...account, role: account.accountType === 'SELLER' ? 'SELLER' : 'USER' };
}

export default function App() {
  const [screen, setScreen] = useState('Home');
  const [account, setAccount] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [chatContext, setChatContext] = useState(null);
  const [colorMode, setColorMode] = useState('light');
  const profile = useMemo(() => account ? toAppProfile(account) : null, [account]);

  useEffect(() => {
    let mounted = true;
    loadThemeMode().then((saved) => {
      if (!mounted) return;
      const mode = applyColorMode(saved === 'dark' ? 'dark' : 'light');
      setColorMode(mode);
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    async function restoreSession() {
      let token = '';
      try { token = await loadAuthToken() || ''; }
      catch { token = ''; }
      if (!mounted) return;
      if (!token) { setAuthReady(true); return; }
      setAuthToken(token);
      try {
        const current = await getCurrentAccount();
        if (mounted) setAccount(current);
      } catch (error) {
        setAuthToken('');
        if (error.status === 401) {
          try { await removeAuthToken(); } catch {}
        } else if (mounted) {
          setAuthMessage('VAYRO could not reach the server. Check that the backend is running, then log in again.');
        }
      } finally {
        if (mounted) setAuthReady(true);
      }
    }
    restoreSession();
    return () => { mounted = false; };
  }, []);

  async function acceptAuthentication(result) {
    await saveAuthToken(result.token);
    setAuthToken(result.token);
    setAccount(result.user);
    setAuthMessage('');
    setScreen('Home');
  }

  async function saveProfile(changes) {
    const updated = await updateAccountProfile({
      displayName: changes.displayName,
      accountType: changes.accountType
    });
    setAccount(updated);
  }

  async function signOut() {
    try { await logoutAccount(); } catch {}
    setAuthToken('');
    try { await removeAuthToken(); } catch {}
    setAccount(null);
    setChatContext(null);
    setAuthMessage('');
    setScreen('Home');
  }

  function navigate(next) {
    setSearchQuery('');
    setScreen(next);
  }
  function search(query) {
    setSearchQuery(query || '');
    setScreen('Search');
  }
  function openChat(context) {
    setChatContext(context);
    setScreen('Chat');
  }
  function changeThemeMode(mode) {
    const savedMode = applyColorMode(mode);
    setColorMode(savedMode);
    saveThemeMode(savedMode).catch(() => {});
  }

  if (!authReady) return <SafeAreaProvider>
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.green, fontWeight: '900', fontSize: 18 }}>VAYRO</Text>
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>Checking your account…</Text>
    </SafeAreaView>
  </SafeAreaProvider>;

  if (!account) return <SafeAreaProvider>
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={['top','left','right','bottom']}>
      <StatusBar style={colorMode === 'dark' ? 'light' : 'dark'} backgroundColor={colors.paper} />
      <AuthScreen onAuthenticated={acceptAuthentication} initialMessage={authMessage} />
    </SafeAreaView>
  </SafeAreaProvider>;

  let content;
  if (screen === 'Home') content = <HomeScreen profile={profile} onNavigate={navigate} onSearch={search} />;
  else if (screen === 'Search') content = <SearchScreen initialQuery={searchQuery} onBack={() => navigate('Home')} onNavigate={navigate} />;
  else if (screen === 'Services') content = <ServicesScreen profile={profile} initialQuery={searchQuery} onBack={() => navigate('Home')} onBooked={() => navigate('Bookings')} onProfile={() => navigate('Profile')} />;
  else if (screen === 'Events') content = <EventsScreen profile={profile} onBack={() => navigate('Home')} onProfile={() => navigate('Profile')} />;
  else if (screen === 'Bookings') content = <BookingsScreen role={profile.role} onBack={() => navigate('Home')} onChat={openChat} />;
  else if (screen === 'Profile') content = <ProfileScreen profile={profile} onSave={saveProfile} onLogout={signOut} onNavigate={navigate} onBack={() => navigate('Home')} themeMode={colorMode} onThemeChange={changeThemeMode} />;
  else if (screen === 'Market') content = <MarketScreen profile={profile} onBack={() => navigate('Home')} onProfile={() => navigate('Profile')} onChat={openChat} />;
  else if (screen === 'Transactions') content = <TransactionsScreen role={profile.role} onBack={() => navigate('Profile')} />;
  else if (screen === 'Chat') content = <ChatScreen conversation={chatContext} profile={profile} onBack={() => navigate(chatContext?.backScreen || 'Bookings')} />;
  else content = <OpportunitiesScreen onBack={() => navigate('Home')} />;

  return <SafeAreaProvider>
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={['top','left','right','bottom']}>
      <StatusBar style={colorMode === 'dark' || screen === 'Home' ? 'light' : 'dark'} backgroundColor={screen === 'Home' ? colors.green : colors.paper} />
      <View style={{ flex: 1 }}>{content}</View>
      <View style={{ minHeight: 62, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingTop: 5 }}>
        {tabs.map((tab) => {
          const active = screen === tab.key;
          return <Pressable key={tab.key} onPress={() => navigate(tab.key)} accessibilityRole="button" accessibilityLabel={tab.key}
            style={{ flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
            <Text style={{ color: active ? colors.green : '#9AA69F', fontSize: 19, fontWeight: '800' }}>{tab.icon}</Text>
            <Text style={{ color: active ? colors.green : '#89958F', fontSize: 9, fontWeight: active ? '900' : '700' }}>{tab.key}</Text>
            {active ? <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: colors.lime, marginTop: 1 }} /> : null}
          </Pressable>;
        })}
      </View>
    </SafeAreaView>
  </SafeAreaProvider>;
}

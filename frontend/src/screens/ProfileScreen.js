import React, { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { ActionButton, Card, ChoiceChips, Field, PageHero, SectionTitle } from '../components';
import { colors } from '../theme';

const accountTypes = ['Buyer', 'Seller'];

export default function ProfileScreen({ profile, onSave, onLogout, onNavigate, onBack, themeMode = 'light', onThemeChange }) {
  const [name, setName] = useState(profile.displayName || '');
  const [accountType, setAccountType] = useState(profile.accountType || 'BUYER');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const isSeller = profile.accountType === 'SELLER';

  useEffect(() => {
    setName(profile.displayName || '');
    setAccountType(profile.accountType || 'BUYER');
    setMessage('');
  }, [profile]);

  async function save() {
    if (!name.trim()) { setMessage('Enter a name for your profile.'); return; }
    setSaving(true);
    setMessage('');
    try {
      await onSave({ displayName: name.trim(), accountType });
      setMessage('Profile saved.');
    } catch (error) { setMessage(error.message || 'Your profile could not be saved.'); }
    finally { setSaving(false); }
  }

  async function logout() {
    setLoggingOut(true);
    await onLogout();
  }

  return <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
    <PageHero title={isSeller ? 'Seller profile' : 'Buyer profile'} subtitle={isSeller ? 'Manage what you offer on VAYRO.' : 'Find services, shop products, and keep track of requests.'} onBack={onBack} />
    <Card>
      <SectionTitle title="Your account" />
      <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 12 }}>{profile.email}</Text>
      <Field label="Display name" value={name} onChangeText={setName} placeholder="Your name" autoCapitalize="words" />
      <Text style={{ color: colors.ink, fontSize: 11, fontWeight: '800' }}>Use VAYRO as a</Text>
      <ChoiceChips options={accountTypes} value={isSeller ? 'Seller' : 'Buyer'} onChange={(choice) => setAccountType(choice.toUpperCase())} />
      <Text style={{ color: colors.muted, fontSize: 10, lineHeight: 15, marginBottom: 9 }}>
        {isSeller ? 'Your seller profile can publish services, products, and events. Switch to Buyer whenever you want to browse and request.' : 'Your buyer profile can browse services and products, request bookings, and place orders. Switch to Seller when you want to publish listings.'}
      </Text>
      {message ? <Text accessibilityRole="alert" style={{ color: message === 'Profile saved.' ? colors.green2 : colors.red, fontSize: 11, lineHeight: 16, marginBottom: 9 }}>{message}</Text> : null}
      <ActionButton title={saving ? 'Saving…' : 'Save profile'} onPress={save} disabled={saving} />
    </Card>

    <Card>
      <SectionTitle title="Appearance" />
      <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>Choose the display that feels comfortable. Your choice is saved on this device.</Text>
      <ChoiceChips options={['Light','Dark']} value={themeMode === 'dark' ? 'Dark' : 'Light'} onChange={(choice) => onThemeChange?.(choice.toLowerCase())} />
    </Card>

    {isSeller ? <>
      <Card>
        <SectionTitle title="Seller workspace" />
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16, marginBottom: 10 }}>Create and manage offers people can discover across VAYRO.</Text>
        <ActionButton title="List or view services" onPress={() => onNavigate('Services')} variant="outline" />
        <ActionButton title="List or view products" onPress={() => onNavigate('Market')} variant="outline" style={{ marginTop: 8 }} />
        <ActionButton title="Create an event" onPress={() => onNavigate('Events')} variant="outline" style={{ marginTop: 8 }} />
      </Card>
      <Card>
        <SectionTitle title="Requests and orders" />
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16, marginBottom: 10 }}>Track current requests and review your previous activity.</Text>
        <ActionButton title="Open transaction history" onPress={() => onNavigate('Transactions')} variant="primary" />
        <ActionButton title="Open bookings" onPress={() => onNavigate('Bookings')} variant="outline" />
        <ActionButton title="Open product orders" onPress={() => onNavigate('Market')} variant="outline" style={{ marginTop: 8 }} />
      </Card>
    </> : <>
      <Card>
        <SectionTitle title="Buyer activity" />
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16, marginBottom: 10 }}>Your service bookings are saved here and linked to your account.</Text>
        <ActionButton title="Open transaction history" onPress={() => onNavigate('Transactions')} />
        <ActionButton title="Open my bookings" onPress={() => onNavigate('Bookings')} variant="outline" />
        <ActionButton title="Browse services" onPress={() => onNavigate('Services')} variant="outline" style={{ marginTop: 8 }} />
      </Card>
      <Card>
        <SectionTitle title="Shop VAYRO" />
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16, marginBottom: 10 }}>Browse products and follow the status of your orders.</Text>
        <ActionButton title="Open Market" onPress={() => onNavigate('Market')} variant="outline" />
      </Card>
    </>}

    <ActionButton title={loggingOut ? 'Logging out…' : 'Log out'} onPress={logout} disabled={loggingOut} variant="outline" style={{ marginTop: 3 }} />
  </ScrollView>;
}

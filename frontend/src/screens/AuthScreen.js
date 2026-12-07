import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { loginAccount, registerAccount } from '../api';
import { ActionButton, Card, ChoiceChips, Field, PageHero } from '../components';
import { colors } from '../theme';

const accountTypes = ['Buyer', 'Seller'];

export default function AuthScreen({ onAuthenticated, initialMessage = '' }) {
  const [mode, setMode] = useState('SIGNUP');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accountType, setAccountType] = useState('BUYER');
  const [pendingAccount, setPendingAccount] = useState(null);
  const [message, setMessage] = useState(initialMessage);
  const [saving, setSaving] = useState(false);

  function changeMode(nextMode) {
    setMode(nextMode);
    setMessage('');
    setPassword('');
    setConfirmPassword('');
  }

  async function submit() {
    setMessage('');
    if (!email.trim() || !password) { setMessage('Enter your email and password.'); return; }
    if (mode === 'SIGNUP') {
      if (!displayName.trim()) { setMessage('Enter the name for your VAYRO profile.'); return; }
      if (password !== confirmPassword) { setMessage('Those passwords do not match.'); return; }
      if (password.length < 10) { setMessage('Use a password with at least 10 characters.'); return; }
      if (password.length > 128) { setMessage('Use a password with no more than 128 characters.'); return; }
    }
    setSaving(true);
    try {
      if (mode === 'SIGNUP') {
        const result = await registerAccount({
          displayName: displayName.trim(), email: email.trim().toLowerCase(), password,
          accountType
        });
        setPendingAccount(result);
        setMode('CONFIRM');
      } else {
        const result = await loginAccount({ email: email.trim().toLowerCase(), password });
        await onAuthenticated(result);
      }
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  if (mode === 'CONFIRM' && pendingAccount) {
    const selectedType = pendingAccount.user.accountType === 'SELLER' ? 'Seller' : 'Buyer';
    async function continueToApp() {
      setSaving(true);
      setMessage('');
      try { await onAuthenticated(pendingAccount); }
      catch (error) { setMessage(error.message || 'Could not finish signing in. Please try again.'); }
      finally { setSaving(false); }
    }
    return <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }} keyboardShouldPersistTaps="handled">
      <PageHero title="Registration confirmed" subtitle="Your VAYRO account has been created." />
      <Card>
        <Text style={{ color: colors.green, fontSize: 15, fontWeight: '900' }}>You’re ready to continue</Text>
        <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 7 }}>Profile: {selectedType}</Text>
        <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>Email: {pendingAccount.user.email}</Text>
        {message ? <Text accessibilityRole="alert" style={{ color: colors.red, fontSize: 11, lineHeight: 16, marginTop: 10 }}>{message}</Text> : null}
        <ActionButton title={saving ? 'Please wait…' : 'Continue to VAYRO'} onPress={continueToApp} disabled={saving} style={{ marginTop: 16 }} />
      </Card>
    </ScrollView>;
  }

  return <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }} keyboardShouldPersistTaps="handled">
    <PageHero title={mode === 'SIGNUP' ? 'Create your account' : 'Welcome back'} subtitle={mode === 'SIGNUP' ? 'Choose how you want to use VAYRO.' : 'Log in to continue to your VAYRO profile.'} />
    <Card>
      {mode === 'SIGNUP' ? <>
        <Field label="Name" value={displayName} onChangeText={setDisplayName} placeholder="Your name" autoCapitalize="words" />
        <Text style={{ color: colors.ink, fontSize: 11, fontWeight: '800' }}>I want to use VAYRO as a</Text>
        <ChoiceChips options={accountTypes} value={accountType === 'SELLER' ? 'Seller' : 'Buyer'} onChange={(choice) => setAccountType(choice.toUpperCase())} />
        <Text style={{ color: colors.muted, fontSize: 10, lineHeight: 15, marginBottom: 9 }}>
          {accountType === 'SELLER' ? 'Seller profiles can publish service and product listings. You can switch to Buyer from Profile later.' : 'Buyer profiles can browse and book services or order products. You can switch to Seller from Profile later.'}
        </Text>
      </> : null}
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      <Field label="Password" value={password} onChangeText={setPassword} placeholder={mode === 'SIGNUP' ? 'At least 10 characters' : 'Your password'} secureTextEntry autoCapitalize="none" autoCorrect={false} />
      {mode === 'SIGNUP' ? <Field label="Confirm password" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Enter the same password again" secureTextEntry autoCapitalize="none" autoCorrect={false} /> : null}
      {message ? <Text accessibilityRole="alert" style={{ color: colors.red, fontSize: 11, lineHeight: 16, marginBottom: 10 }}>{message}</Text> : null}
      <ActionButton title={saving ? 'Please wait…' : mode === 'SIGNUP' ? 'Create account' : 'Log in'} onPress={submit} disabled={saving} />
      <View style={{ alignItems: 'center', marginTop: 13 }}>
        <Text style={{ color: colors.muted, fontSize: 11 }}>
          {mode === 'SIGNUP' ? 'Already have an account?' : 'New to VAYRO?'}
        </Text>
        <ActionButton title={mode === 'SIGNUP' ? 'Log in' : 'Create an account'} variant="quiet" onPress={() => changeMode(mode === 'SIGNUP' ? 'LOGIN' : 'SIGNUP')} style={{ minHeight: 36, marginTop: 2 }} />
      </View>
    </Card>
  </ScrollView>;
}

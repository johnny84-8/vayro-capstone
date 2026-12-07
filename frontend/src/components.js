import React from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { colors } from './theme';

export function PageHero({ title, subtitle, onBack }) {
  return <View style={{ backgroundColor: colors.green, borderRadius: 20, padding: 18, marginBottom: 16 }}>
    {onBack ? <Pressable onPress={onBack} accessibilityRole="button"><Text style={{ color: colors.lime, fontWeight: '800', marginBottom: 12 }}>‹  Home</Text></Pressable> : null}
    <Text style={{ color: colors.lime, fontSize: 10, fontWeight: '900', letterSpacing: 1 }}>VAYRO</Text>
    <Text style={{ color: colors.white, fontSize: 23, fontWeight: '900', marginTop: 5 }}>{title}</Text>
    {subtitle ? <Text style={{ color: '#D5E5DD', fontSize: 12, lineHeight: 18, marginTop: 6 }}>{subtitle}</Text> : null}
  </View>;
}

export function SectionTitle({ title, action, onAction }) {
  return <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, marginBottom: 10 }}>
    <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '900' }}>{title}</Text>
    {action ? <Pressable onPress={onAction} accessibilityRole="button"><Text style={{ color: colors.green2, fontSize: 12, fontWeight: '800' }}>{action}</Text></Pressable> : null}
  </View>;
}

export function ActionButton({ title, onPress, variant = 'primary', disabled = false, style }) {
  const outline = variant === 'outline';
  const quiet = variant === 'quiet';
  return <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
    style={({ pressed }) => [{ minHeight: 44, borderRadius: 13, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center',
      backgroundColor: outline || quiet ? 'transparent' : colors.green,
      borderWidth: outline ? 1 : 0, borderColor: colors.line,
      opacity: disabled ? 0.5 : pressed ? 0.82 : 1 }, style]}>
    <Text style={{ color: outline || quiet ? colors.green : colors.white, fontSize: 12, fontWeight: '900' }}>{title}</Text>
  </Pressable>;
}

export function Field({ label, value, onChangeText, placeholder, multiline = false, keyboardType = 'default', autoCapitalize = 'sentences', autoCorrect = true, secureTextEntry = false }) {
  return <View style={{ marginBottom: 11 }}>
    <Text style={{ color: colors.ink, fontSize: 11, fontWeight: '800', marginBottom: 5 }}>{label}</Text>
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#93A19A"
      multiline={multiline} keyboardType={keyboardType} autoCapitalize={autoCapitalize} autoCorrect={autoCorrect} secureTextEntry={secureTextEntry}
      style={{ minHeight: multiline ? 82 : 44, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface,
        color: colors.ink, paddingHorizontal: 12, paddingVertical: multiline ? 10 : 0, fontSize: 12, textAlignVertical: multiline ? 'top' : 'center' }} />
  </View>;
}

export function ChoiceChips({ options, value, onChange }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 }}>
    {options.map((option) => <Pressable key={option} onPress={() => onChange(option)} accessibilityRole="button"
      style={{ borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: value === option ? colors.green : colors.surface,
        borderWidth: 1, borderColor: value === option ? colors.green : colors.line }}>
      <Text style={{ color: value === option ? colors.white : colors.muted, fontWeight: '800', fontSize: 10 }}>{option}</Text>
    </Pressable>)}
  </View>;
}

export function StarPicker({ value, onChange, size = 30 }) {
  const rating = Number(value) || 0;
  return <View accessibilityLabel={`Rating ${rating} out of 5`} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginVertical: 10 }}>
    {[1,2,3,4,5].map((star) => <Pressable key={star} onPress={() => onChange(star)} accessibilityRole="button"
      accessibilityLabel={`${star} star${star === 1 ? '' : 's'}`} accessibilityState={{ selected: rating === star }}>
      <Text style={{ fontSize: size, color: star <= rating ? colors.amber : colors.line, lineHeight: size + 4 }}>{star <= rating ? '★' : '☆'}</Text>
    </Pressable>)}
  </View>;
}

export function EmptyState({ title, body, action, onAction, loading = false }) {
  return <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 18, alignItems: 'center', marginVertical: 8 }}>
    {loading ? <ActivityIndicator color={colors.green} style={{ marginBottom: 8 }} /> : null}
    <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '900', textAlign: 'center' }}>{title}</Text>
    <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 5 }}>{body}</Text>
    {action ? <ActionButton title={action} onPress={onAction} variant="outline" style={{ alignSelf: 'stretch', marginTop: 12 }} /> : null}
  </View>;
}

export function SheetModal({ visible, title, onClose, children }) {
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#071F1BCC' }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ maxHeight: '88%', backgroundColor: colors.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ color: colors.ink, fontWeight: '900', fontSize: 18 }}>{title}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close"><Text style={{ color: colors.muted, fontSize: 25 }}>×</Text></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </View>
  </Modal>;
}

export function Card({ children, style }) {
  return <View style={[{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 17, padding: 14, marginBottom: 11 }, style]}>{children}</View>;
}

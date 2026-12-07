import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { getServices } from '../api';
import { ActionButton, Card, EmptyState, SectionTitle } from '../components';
import { colors } from '../theme';

const areas = [
  { name: 'Services', icon: '✦' }, { name: 'Events', icon: '◷' },
  { name: 'Market', icon: '▱' }, { name: 'Opportunities', icon: '↗' }
];
const money = (value) => '₦' + Number(value || 0).toLocaleString();

export default function HomeScreen({ profile, onNavigate, onSearch }) {
  const [query, setQuery] = useState('');
  const [services, setServices] = useState([]);
  useEffect(() => { getServices().then(setServices).catch(() => setServices([])); }, []);

  return <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
    <View style={{ backgroundColor: colors.green, padding: 20, paddingTop: 12, borderBottomLeftRadius: 27, borderBottomRightRadius: 27 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <View style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.green, fontWeight: '900', fontSize: 18 }}>V</Text></View>
          <Text style={{ color: colors.white, fontWeight: '900', letterSpacing: 2, fontSize: 18 }}>VAYRO</Text>
        </View>
        <Pressable onPress={() => onNavigate('Profile')} accessibilityRole="button" style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF25', borderWidth: 1, borderColor: '#FFFFFF55', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.white, fontWeight: '900' }}>{(profile.displayName || 'V').charAt(0).toUpperCase()}</Text>
        </Pressable>
      </View>
      <Text style={{ color: '#D5E5DD', fontSize: 10, marginTop: 18 }}>YOUR AREA</Text>
      <Text style={{ color: colors.white, fontWeight: '800', marginTop: 3 }}>Explore nearby</Text>
      <Text style={{ color: colors.white, fontSize: 25, lineHeight: 31, fontWeight: '900', marginTop: 21 }}>Find what you need.{ '\n' }<Text style={{ color: colors.lime }}>All in one place.</Text></Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 13, marginTop: 17, height: 48 }}>
        <Text style={{ fontSize: 18, color: colors.green, marginRight: 10 }}>⌕</Text>
        <TextInput value={query} onChangeText={setQuery} onSubmitEditing={() => onSearch(query)} returnKeyType="search" placeholder="Services, events, products…" placeholderTextColor="#82918C" style={{ flex: 1, color: colors.ink, fontSize: 12 }} />
        <Pressable onPress={() => onSearch(query)} accessibilityRole="button"><Text style={{ color: colors.green, fontSize: 17 }}>☷</Text></Pressable>
      </View>
    </View>

    <View style={{ paddingHorizontal: 17, paddingTop: 20 }}>
      <SectionTitle title="Explore VAYRO" action="See all" onAction={() => onNavigate('Services')} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {areas.map((area) => <Pressable key={area.name} onPress={() => onNavigate(area.name)} accessibilityRole="button"
          style={{ flex: 1, minHeight: 82, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
          <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.paleGreen, alignItems: 'center', justifyContent: 'center', marginBottom: 7 }}><Text style={{ color: colors.green, fontSize: 18, fontWeight: '900' }}>{area.icon}</Text></View>
          <Text numberOfLines={1} style={{ color: colors.ink, fontWeight: '800', fontSize: 9 }}>{area.name}</Text>
        </Pressable>)}
      </View>

      <SectionTitle title="Services near you" action="Browse →" onAction={() => onNavigate('Services')} />
      {services.length ? services.slice(0, 2).map((service) => <Card key={String(service.id)}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '900', flex: 1 }}>{service.title}</Text>
          <Text style={{ color: colors.green, fontWeight: '900', fontSize: 13 }}>{money(service.price)}</Text>
        </View>
        <Text style={{ color: colors.muted, fontSize: 10, marginTop: 5 }}>{service.category} · {service.location}</Text>
        <Text numberOfLines={2} style={{ color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 8 }}>{service.description}</Text>
      </Card>) : <EmptyState title="Services near you" body="Provider listings will appear here as they are posted." action="Browse services" onAction={() => onNavigate('Services')} />}
    </View>
  </ScrollView>;
}

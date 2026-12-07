import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { getEvents, getOpportunities, getProducts, getServices } from '../api';
import { ActionButton, Card, EmptyState, PageHero, SectionTitle } from '../components';
import { colors } from '../theme';

export default function SearchScreen({ initialQuery = '', onBack, onNavigate }) {
  const [query, setQuery] = useState(initialQuery);
  const [services, setServices] = useState([]);
  const [events, setEvents] = useState([]);
  const [products, setProducts] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { setQuery(initialQuery); }, [initialQuery]);
  useEffect(() => {
    Promise.all([getServices().catch(() => []), getEvents().catch(() => []), getProducts().catch(() => []), getOpportunities().catch(() => [])]).then(([serviceData, eventData, productData, opportunityData]) => {
      setServices(serviceData); setEvents(eventData); setProducts(productData); setOpportunities(opportunityData); setLoading(false);
    });
  }, []);
  const normalized = query.trim().toLowerCase();
  const visibleServices = useMemo(() => services.filter((item) => !normalized || [item.title,item.category,item.description,item.location].join(' ').toLowerCase().includes(normalized)), [services, normalized]);
  const visibleEvents = useMemo(() => events.filter((item) => !normalized || [item.title,item.category,item.description,item.venue,item.location].join(' ').toLowerCase().includes(normalized)), [events, normalized]);
  const visibleProducts = useMemo(() => products.filter((item) => !normalized || [item.title,item.category,item.description,item.location].join(' ').toLowerCase().includes(normalized)), [products, normalized]);
  const visibleOpportunities = useMemo(() => opportunities.filter((item) => !normalized || [item.title,item.category,item.description,item.organization,item.location].join(' ').toLowerCase().includes(normalized)), [opportunities, normalized]);
  return <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
    <PageHero title="Search VAYRO" subtitle="Search across services, events, products, and opportunities." onBack={onBack} />
    <TextInput value={query} onChangeText={setQuery} placeholder="What are you looking for?" placeholderTextColor="#82918C" style={{ height: 46, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, color: colors.ink, fontSize: 12, marginBottom: 14 }} />
    {loading ? <EmptyState title="Searching VAYRO" body="Getting current listings…" loading /> : <>
      <SectionTitle title="Services" action="See all" onAction={() => onNavigate('Services')} />
      {visibleServices.length ? visibleServices.slice(0, 4).map((item) => <Card key={'s' + item.id}>
        <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '900' }}>{item.title}</Text>
        <Text style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>{item.category} · {item.location}</Text>
      </Card>) : <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 14 }}>No matching services.</Text>}
      <SectionTitle title="Events" action="See all" onAction={() => onNavigate('Events')} />
      {visibleEvents.length ? visibleEvents.slice(0, 4).map((item) => <Card key={'e' + item.id}>
        <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '900' }}>{item.title}</Text>
        <Text style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>{item.category} · {item.venue} · {item.date}</Text>
      </Card>) : <Text style={{ color: colors.muted, fontSize: 11 }}>No matching events.</Text>}
      <SectionTitle title="Market" action="See all" onAction={() => onNavigate('Market')} />
      {visibleProducts.length ? visibleProducts.slice(0, 3).map((item) => <Card key={'p' + item.id}><Text style={{ color: colors.ink, fontSize: 13, fontWeight: '900' }}>{item.title}</Text><Text style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>{item.category} · {item.location}</Text></Card>) : <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 14 }}>No matching products.</Text>}
      <SectionTitle title="Opportunities" action="See all" onAction={() => onNavigate('Opportunities')} />
      {visibleOpportunities.length ? visibleOpportunities.slice(0, 3).map((item) => <Card key={'o' + item.id}><Text style={{ color: colors.ink, fontSize: 13, fontWeight: '900' }}>{item.title}</Text><Text style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>{item.category} · {item.organization} · {item.location}</Text></Card>) : <Text style={{ color: colors.muted, fontSize: 11 }}>No matching opportunities.</Text>}
    </>}
  </ScrollView>;
}

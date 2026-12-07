import React, { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { createBooking, createService, getServices } from '../api';
import { ActionButton, Card, ChoiceChips, EmptyState, Field, PageHero, SectionTitle, SheetModal } from '../components';
import { colors } from '../theme';

const blankService = { title: '', category: 'Home services', description: '', price: '', priceMax: '', negotiable: false, location: '', availability: 'Monday, Thursday: 9am–6pm; Tuesday, Wednesday, Friday: 9am–5pm' };
const money = (value) => '₦' + Number(value || 0).toLocaleString();
const serviceTemplates = [
  { label: 'Home cleaning', title: 'Home cleaning services', category: 'Home services', description: 'Describe the home cleaning work and areas you cover.', price: '8000', priceMax: '', negotiable: false },
  { label: 'Barbing', title: 'Barbing services', category: 'Personal care', description: 'Describe your barbering services and what is included.', price: '2500', priceMax: '', negotiable: false },
  { label: 'Home lesson', title: 'Home lesson', category: 'Education & tutoring', description: 'Describe the subjects and lesson format you offer.', price: '25000', priceMax: '30000', negotiable: true },
  { label: 'Fitness trainer', title: 'Personal fitness trainer', category: 'Health & fitness', description: 'Describe your training sessions and fitness specialties.', price: '45000', priceMax: '50000', negotiable: true }
];
function servicePriceLabel(service) {
  if (service.negotiable && service.priceMax) return `${money(service.price)}–${money(service.priceMax)} · negotiable`;
  return money(service.price);
}

export default function ServicesScreen({ profile, initialQuery = '', onBooked, onBack, onProfile }) {
  const [services, setServices] = useState([]);
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [showListing, setShowListing] = useState(false);
  const [draft, setDraft] = useState(blankService);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [bookingService, setBookingService] = useState(null);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('');
  const [saving, setSaving] = useState(false);

  async function refresh() {
    setLoading(true);
    try { setServices(await getServices()); setMessage(''); }
    catch { setMessage('Services are not available right now. Check your connection and try again.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { setQuery(initialQuery); }, [initialQuery]);
  useEffect(() => { refresh(); }, []);

  const visibleServices = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return services;
    return services.filter((item) => [item.title,item.category,item.description,item.location,item.sellerName].join(' ').toLowerCase().includes(normalized));
  }, [query, services]);
  const setField = (key, value) => {
    setDraft((old) => ({ ...old, [key]: value }));
    setSelectedTemplate('');
  };
  const isSeller = profile.accountType === 'SELLER' || profile.role === 'SELLER';

  function chooseTemplate(label) {
    const template = serviceTemplates.find((item) => item.label === label);
    if (!template) return;
    setSelectedTemplate(label);
    setDraft((old) => ({ ...old, title: template.title, category: template.category,
      description: template.description, price: template.price, priceMax: template.priceMax,
      negotiable: template.negotiable }));
  }

  async function publishService() {
    if (!draft.title.trim() || !draft.category.trim() || !draft.description.trim() || !draft.location.trim() || !draft.availability.trim() || Number(draft.price) <= 0) {
      setMessage('Complete each field and enter a price above zero.'); return;
    }
    setSaving(true);
    try {
      const saved = await createService({ ...draft, title: draft.title.trim(), price: Number(draft.price), sellerName: profile.displayName || 'VAYRO seller' });
      setServices((old) => [saved, ...old]);
      setDraft(blankService);
      setSelectedTemplate('');
      setShowListing(false);
      setMessage('Your service is now listed.');
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  async function sendBookingRequest() {
    if (!bookingDate.trim() || !bookingTime.trim()) { setMessage('Enter a preferred date and time.'); return; }
    setSaving(true);
    try {
      await createBooking({ serviceId: String(bookingService.id), date: bookingDate.trim(), time: bookingTime.trim() });
      setBookingService(null);
      setBookingDate(''); setBookingTime('');
      Alert.alert('Request sent', 'The provider can review your request. Payment is due after the work is complete and you confirm it.');
      onBooked?.();
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  return <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
    <PageHero title="Services" subtitle="Find a provider, ask a question, and request a time that works." onBack={onBack} />
    <TextInput value={query} onChangeText={setQuery} placeholder="Search services or providers…" placeholderTextColor="#82918C" style={{ height: 46, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, color: colors.ink, fontSize: 12, marginBottom: 14 }} />
    <SectionTitle title="Available services" />
    {isSeller
      ? <ActionButton title="+ List a service" onPress={() => { setMessage(''); setShowListing(true); }} style={{ marginBottom: 9 }} />
      : <ActionButton title="Offer a service? Switch to Seller" onPress={onProfile} variant="outline" style={{ marginBottom: 9 }} />}
    {message ? <Text style={{ color: message.includes('listed') ? colors.green2 : colors.red, fontSize: 11, lineHeight: 16, marginVertical: 8 }}>{message}</Text> : null}
    {loading ? <EmptyState title="Loading services" body="Getting current listings…" loading /> : visibleServices.length ? visibleServices.map((service) => <Card key={String(service.id)}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '900', flex: 1 }}>{service.title}</Text>
        <Text style={{ color: colors.green, fontSize: 12, fontWeight: '900', textAlign: 'right', maxWidth: 155 }}>{servicePriceLabel(service)}</Text>
      </View>
      <Text style={{ color: colors.muted, fontSize: 10, marginTop: 6 }}>{service.category} · {service.sellerName || 'VAYRO provider'}</Text>
      <Text style={{ color: colors.muted, fontSize: 10, marginTop: 5 }}>Location: {service.location}</Text>
      <Text style={{ color: colors.muted, fontSize: 10, marginTop: 3 }}>Hours: {service.availability}</Text>
      <Text style={{ color: colors.ink, fontSize: 11, lineHeight: 16, marginTop: 8 }}>{service.description}</Text>
      {isSeller
        ? <Text style={{ color: colors.green2, fontSize: 10, fontWeight: '800', marginTop: 10 }}>{service.sellerUserId === profile.id ? 'Your listing' : 'Seller listing'}</Text>
        : service.sellerUserId === profile.id
          ? <Text style={{ color: colors.muted, fontSize: 10, marginTop: 10 }}>You can’t book a listing under the same account. Use another Buyer account.</Text>
          : <ActionButton title="Request booking" onPress={() => { setBookingService(service); setMessage(''); }} style={{ marginTop: 12 }} />}
    </Card>) : <EmptyState title="No services found" body={message || 'When a Seller offers home cleaning, barbing, lessons, fitness training, or another service, it will appear here and can be booked.'} action="Refresh" onAction={refresh} />}

    <SheetModal visible={showListing} title="List a service" onClose={() => setShowListing(false)}>
      <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16, marginBottom: 5 }}>Choose one of the fixed service types, then publish it under your Seller profile. Buyers can book your listing.</Text>
      <Text style={{ color: colors.ink, fontSize: 11, fontWeight: '800', marginTop: 8 }}>Fixed service type</Text>
      <ChoiceChips options={serviceTemplates.map((item) => item.label)} value={selectedTemplate} onChange={chooseTemplate} />
      <Field label="Service name" value={draft.title} onChangeText={(v) => setField('title', v)} placeholder="e.g. Home cleaning" />
      <Field label="Category" value={draft.category} onChangeText={(v) => setField('category', v)} placeholder="e.g. Home services" />
      <Field label="Description" value={draft.description} onChangeText={(v) => setField('description', v)} placeholder="Describe what you offer" multiline />
      <Field label={draft.negotiable ? 'Starting price (₦)' : 'Fixed price (₦)'} value={draft.price} onChangeText={(v) => setField('price', v)} placeholder="18000" keyboardType="numeric" />
      {draft.negotiable ? <Field label="Maximum negotiable price (₦)" value={draft.priceMax} onChangeText={(v) => setField('priceMax', v)} placeholder="30000" keyboardType="numeric" /> : null}
      <Field label="Location" value={draft.location} onChangeText={(v) => setField('location', v)} placeholder="City or area" />
      <Field label="Weekly availability" value={draft.availability} onChangeText={(v) => setField('availability', v)} placeholder="Days and hours" multiline />
      <ActionButton title={saving ? 'Saving…' : 'Publish service'} onPress={publishService} disabled={saving} />
    </SheetModal>

    <SheetModal visible={Boolean(bookingService)} title="Request a booking" onClose={() => setBookingService(null)}>
      {bookingService ? <>
        <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '800', marginBottom: 5 }}>{bookingService.title} · {servicePriceLabel(bookingService)}</Text>
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16, marginBottom: 12 }}>The Seller offering this service receives your request. For negotiable services, the Seller confirms the agreed amount when accepting. Payment is due through VAYRO only after the work is complete and you confirm it.</Text>
        <Field label="Preferred date" value={bookingDate} onChangeText={setBookingDate} placeholder="YYYY-MM-DD" />
        <Field label="Preferred time" value={bookingTime} onChangeText={setBookingTime} placeholder="HH:MM" />
        <ActionButton title={saving ? 'Sending…' : 'Send booking request'} onPress={sendBookingRequest} disabled={saving} />
      </> : null}
    </SheetModal>
  </ScrollView>;
}

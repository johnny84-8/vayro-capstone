import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { createEvent, getEvents } from '../api';
import { ActionButton, Card, ChoiceChips, EmptyState, Field, PageHero, SectionTitle, SheetModal } from '../components';
import { colors } from '../theme';

const eventCategories = ['Concerts', 'Main Events', 'Special Matches', 'Christmas Events'];
const categoryFilters = ['All events', ...eventCategories];
const blankEvent = { title: '', category: 'Concerts', description: '', venue: '', location: '', date: '', time: '', price: '', bookingUrl: '' };
const money = (value) => '₦' + Number(value || 0).toLocaleString();

export default function EventsScreen({ profile, onBack, onProfile }) {
  const [events, setEvents] = useState([]);
  const [category, setCategory] = useState('All events');
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState(blankEvent);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const setField = (key, value) => setDraft((old) => ({ ...old, [key]: value }));

  async function refresh() {
    setLoading(true);
    try { setEvents(await getEvents()); setMessage(''); }
    catch { setMessage('Events are not available right now. Check your connection and try again.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);
  const visibleEvents = useMemo(() => category === 'All events' ? events : events.filter((event) => event.category === category), [events, category]);

  async function publish() {
    if (!draft.title.trim() || !draft.description.trim() || !draft.venue.trim() || !draft.location.trim() || !draft.date.trim() || !draft.time.trim()) {
      setMessage('Complete the event name, details, venue, location, date, and time.'); return;
    }
    if (profile.role !== 'SELLER') { setMessage('Switch to your Seller profile to publish events.'); return; }
    setSaving(true);
    try {
      const saved = await createEvent({ ...draft, price: draft.price ? Number(draft.price) : null, organizer: profile.displayName || 'VAYRO organizer' });
      setEvents((old) => [saved, ...old]);
      setCategory(saved.category);
      setDraft(blankEvent);
      setShowForm(false);
      setMessage('Your event is now listed.');
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  async function openPartner(link) {
    if (!link) { Alert.alert('Ticket options', 'The organizer has not added a booking partner link yet.'); return; }
    try { await Linking.openURL(link); }
    catch { Alert.alert('Link unavailable', 'This ticket link could not be opened.'); }
  }

  return <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
    <PageHero title="Events" subtitle="Fixed calendar dates, concerts, special matches, and community events." onBack={onBack} />
    <SectionTitle title="Explore by type" />
    <ChoiceChips options={categoryFilters} value={category} onChange={setCategory} />
    {category === 'Special Matches' ? <View style={{ backgroundColor: colors.paleGreen, borderRadius: 13, padding: 12, marginBottom: 12 }}><Text style={{ color: colors.green2, fontSize: 11, lineHeight: 16 }}>Special Match ticket options come from event-booking partners. Open a partner link from an event listing.</Text></View> : null}
    {profile.role === 'SELLER' ? <ActionButton title="+ List an event" onPress={() => { setShowForm(true); setMessage(''); }} style={{ marginBottom: 10 }} /> : <ActionButton title="Switch to Seller to list events" onPress={onProfile} variant="outline" style={{ marginBottom: 10 }} />}
    <SectionTitle title={category} />
    {message ? <Text style={{ color: message.includes('listed') ? colors.green2 : colors.red, fontSize: 11, lineHeight: 16, marginVertical: 8 }}>{message}</Text> : null}
    {loading ? <EmptyState title="Loading events" body="Getting current listings…" loading /> : visibleEvents.length ? visibleEvents.map((event) => <Card key={String(event.id)}>
      <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '900' }}>{event.title}</Text>
      <Text style={{ color: colors.muted, fontSize: 10, marginTop: 6 }}>{event.venue} · {event.location}</Text>
      <Text style={{ color: colors.muted, fontSize: 10, marginTop: 3 }}>{event.date} at {event.time} · {event.organizer || 'VAYRO organizer'}</Text>
      <Text style={{ color: colors.ink, fontSize: 11, lineHeight: 16, marginTop: 8 }}>{event.description}</Text>
      {event.isFixed ? <Text style={{ color: colors.green2, fontSize: 9, fontWeight: '900', marginTop: 9 }}>FIXED EVENT · {event.recurrence?.toUpperCase()}</Text> : null}
      {event.price ? <Text style={{ color: colors.green, fontSize: 13, fontWeight: '900', marginTop: 8 }}>{money(event.price)}</Text> : null}
      {event.bookingUrl || event.price ? <ActionButton title={event.bookingUrl ? 'View ticket options with partner' : 'Ticket options'} variant={event.bookingUrl ? 'primary' : 'outline'} onPress={() => openPartner(event.bookingUrl)} style={{ marginTop: 11 }} /> : <Text style={{ color: colors.muted, fontSize: 10, marginTop: 9 }}>Venue and ticket details will be announced.</Text>}
    </Card>) : <EmptyState title="No events here yet" body={message || 'When organizers publish events in this category, they will appear here.'} action="Refresh" onAction={refresh} />}

    <SheetModal visible={showForm} title="List an event" onClose={() => setShowForm(false)}>
      <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16, marginBottom: 10 }}>Special Match listings can include a booking-company link for ticket options.</Text>
      <Field label="Event name" value={draft.title} onChangeText={(v) => setField('title', v)} placeholder="Name of the event" />
      <Text style={{ color: colors.ink, fontSize: 11, fontWeight: '800' }}>Category</Text>
      <ChoiceChips options={eventCategories} value={draft.category} onChange={(v) => setField('category', v)} />
      <Field label="Event details" value={draft.description} onChangeText={(v) => setField('description', v)} placeholder="Tell people what to expect" multiline />
      <Field label="Venue" value={draft.venue} onChangeText={(v) => setField('venue', v)} placeholder="Venue name" />
      <Field label="Location" value={draft.location} onChangeText={(v) => setField('location', v)} placeholder="City or area" />
      <Field label="Date" value={draft.date} onChangeText={(v) => setField('date', v)} placeholder="YYYY-MM-DD" />
      <Field label="Time" value={draft.time} onChangeText={(v) => setField('time', v)} placeholder="HH:MM" />
      <Field label="Ticket price (optional)" value={draft.price} onChangeText={(v) => setField('price', v)} placeholder="Leave blank if not listed" keyboardType="numeric" />
      <Field label="Partner ticket link (optional)" value={draft.bookingUrl} onChangeText={(v) => setField('bookingUrl', v)} placeholder="https://…" autoCapitalize="none" />
      <ActionButton title={saving ? 'Publishing…' : 'Publish event'} onPress={publish} disabled={saving} />
    </SheetModal>
  </ScrollView>;
}

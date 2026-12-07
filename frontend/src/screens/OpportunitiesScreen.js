import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, ScrollView, Text } from 'react-native';
import { createOpportunity, getOpportunities } from '../api';
import { ActionButton, Card, ChoiceChips, EmptyState, Field, PageHero, SectionTitle, SheetModal } from '../components';
import { colors } from '../theme';

const browseCategories = ['All', 'Jobs', 'Internships', 'Gigs'];
const postCategories = ['Jobs', 'Internships', 'Gigs'];
const blankOpportunity = { title: '', category: 'Jobs', description: '', organization: '', location: '', compensation: '', requirements: '', deadline: '', applicationUrl: '' };

export default function OpportunitiesScreen({ onBack }) {
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState(blankOpportunity);
  const [saving, setSaving] = useState(false);
  const setField = (key, value) => setDraft((old) => ({ ...old, [key]: value }));
  async function refresh() {
    setLoading(true);
    try { setItems(await getOpportunities()); setMessage(''); }
    catch { setMessage('Opportunities are not available right now. Check your connection and try again.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);
  const visible = useMemo(() => items.filter((item) => category === 'All' || item.category === category), [items, category]);
  async function publish() {
    if (!draft.title.trim() || !draft.description.trim() || !draft.organization.trim() || !draft.location.trim()) {
      setMessage('Complete the title, details, organization, and location.'); return;
    }
    setSaving(true);
    try {
      const saved = await createOpportunity({ ...draft, deadline: draft.deadline.trim() || null });
      setItems((old) => [saved, ...old]); setCategory(saved.category); setDraft(blankOpportunity); setShowForm(false); setMessage('Your opportunity is listed.');
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }
  async function apply(item) {
    if (item.isDemo) { Alert.alert('Sample listing', 'This is only an example for the VAYRO presentation. There is no real vacancy to apply for.'); return; }
    if (!item.applicationUrl) { Alert.alert('Application details', 'The organization has not added an application link yet.'); return; }
    try { await Linking.openURL(item.applicationUrl); }
    catch { Alert.alert('Link unavailable', 'This application link could not be opened.'); }
  }

  return <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
    <PageHero title="Opportunities" subtitle="Find work and ways to build experience." onBack={onBack} />
    <SectionTitle title="Browse by type" />
    <ChoiceChips options={browseCategories} value={category} onChange={setCategory} />
    <ActionButton title="+ Post an opportunity" onPress={() => { setShowForm(true); setMessage(''); }} style={{ marginBottom: 10 }} />
    <SectionTitle title={category} />
    {message ? <Text style={{ color: message.includes('listed') ? colors.green2 : colors.red, fontSize: 11, lineHeight: 16, marginVertical: 8 }}>{message}</Text> : null}
    {loading ? <EmptyState title="Loading opportunities" body="Getting current listings…" loading /> : visible.length ? visible.map((item) => <Card key={String(item.id)}>
      {item.isDemo ? <Text style={{ color: colors.amber, fontSize: 9, fontWeight: '900', marginBottom: 6 }}>SAMPLE JOB · DEMONSTRATION ONLY</Text> : null}
      <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '900' }}>{item.title}</Text>
      <Text style={{ color: colors.muted, fontSize: 10, marginTop: 5 }}>{item.category} · {item.organization} · {item.location}</Text>
      {item.compensation ? <Text style={{ color: colors.green2, fontSize: 10, fontWeight: '800', marginTop: 5 }}>Pay / benefits: {item.compensation}</Text> : null}
      {item.requirements ? <Text style={{ color: colors.ink, fontSize: 10, lineHeight: 15, marginTop: 6 }}>Requirements: {item.requirements}</Text> : null}
      {item.deadline ? <Text style={{ color: colors.muted, fontSize: 10, marginTop: 3 }}>Deadline: {item.deadline}</Text> : null}
      <Text style={{ color: colors.ink, fontSize: 11, lineHeight: 16, marginTop: 8 }}>{item.description}</Text>
      <ActionButton title={item.isDemo ? 'Sample listing · no application' : item.applicationUrl ? 'View application details' : 'Application details unavailable'} variant={item.applicationUrl && !item.isDemo ? 'primary' : 'outline'} onPress={() => apply(item)} disabled={Boolean(item.isDemo)} style={{ marginTop: 11 }} />
    </Card>) : <EmptyState title="No listings in this section yet" body={message || 'New opportunities will appear here when they are posted.'} action="Refresh" onAction={refresh} />}
    <SheetModal visible={showForm} title="Post an opportunity" onClose={() => setShowForm(false)}>
      <Field label="Title" value={draft.title} onChangeText={(v) => setField('title', v)} placeholder="Role or opportunity" />
      <Text style={{ color: colors.ink, fontSize: 11, fontWeight: '800' }}>Type</Text>
      <ChoiceChips options={postCategories} value={draft.category} onChange={(v) => setField('category', v)} />
      <Field label="Details" value={draft.description} onChangeText={(v) => setField('description', v)} placeholder="Describe the opportunity" multiline />
      <Field label="Organization" value={draft.organization} onChangeText={(v) => setField('organization', v)} placeholder="Organization name" />
      <Field label="Location" value={draft.location} onChangeText={(v) => setField('location', v)} placeholder="City or remote" />
      <Field label="Pay or benefits (optional)" value={draft.compensation} onChangeText={(v) => setField('compensation', v)} placeholder="e.g. ₦75,000 monthly or lunch provided" />
      <Field label="Requirements (optional)" value={draft.requirements} onChangeText={(v) => setField('requirements', v)} placeholder="Skills, age or experience requirements" multiline />
      <Field label="Deadline (optional)" value={draft.deadline} onChangeText={(v) => setField('deadline', v)} placeholder="YYYY-MM-DD" />
      <Field label="Application link (optional)" value={draft.applicationUrl} onChangeText={(v) => setField('applicationUrl', v)} placeholder="https://…" autoCapitalize="none" />
      <ActionButton title={saving ? 'Publishing…' : 'Publish opportunity'} onPress={publish} disabled={saving} />
    </SheetModal>
  </ScrollView>;
}

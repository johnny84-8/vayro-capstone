import React, { useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { getConversationMessages, sendConversationMessage } from '../api';
import { ActionButton, Card, EmptyState, PageHero } from '../components';
import { colors } from '../theme';

export default function ChatScreen({ conversation, profile, onBack }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!conversation?.relatedId) { setLoading(false); return; }
      try {
        const items = await getConversationMessages(conversation.relatedType, conversation.relatedId);
        if (mounted) { setMessages(items); setMessage(''); }
      } catch (error) { if (mounted) setMessage(error.message || 'Messages are not available right now.'); }
      finally { if (mounted) setLoading(false); }
    }
    load();
    const timer = setInterval(load, 4000);
    return () => { mounted = false; clearInterval(timer); };
  }, [conversation?.relatedId, conversation?.relatedType]);

  async function send() {
    const content = draft.trim();
    if (!content || !conversation?.relatedId) return;
    setSending(true);
    try {
      const saved = await sendConversationMessage(conversation.relatedType, conversation.relatedId, content);
      setMessages((old) => [...old, saved]); setDraft(''); setMessage('');
    } catch (error) { setMessage(error.message || 'Message could not be sent.'); }
    finally { setSending(false); }
  }

  return <View style={{ flex: 1, backgroundColor: colors.paper }}>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
      <PageHero title="Messages" subtitle={`${conversation?.title || 'VAYRO request'} · ${conversation?.participant || 'Other participant'}`} onBack={onBack} />
      <Card style={{ backgroundColor: colors.paleGreen }}>
        <Text style={{ color: colors.green2, fontSize: 10, lineHeight: 15 }}>Keep booking and delivery details in this conversation so both sides can follow the request.</Text>
      </Card>
      {message ? <Text style={{ color: colors.red, fontSize: 11, lineHeight: 16, marginBottom: 10 }}>{message}</Text> : null}
      {loading ? <EmptyState title="Loading messages" body="Checking for new messages…" loading /> : messages.length ? messages.map((item) => {
        const mine = item.senderUserId === profile.id;
        return <View key={String(item.id)} style={{ alignItems: mine ? 'flex-end' : 'flex-start', marginBottom: 10 }}>
          <View style={{ maxWidth: '84%', backgroundColor: mine ? colors.green : colors.surface, borderWidth: 1, borderColor: mine ? colors.green : colors.line, borderRadius: 16, paddingHorizontal: 13, paddingVertical: 10 }}>
            <Text style={{ color: mine ? colors.white : colors.ink, fontSize: 10, fontWeight: '900', marginBottom: 4 }}>{mine ? 'You' : item.senderName}</Text>
            <Text style={{ color: mine ? colors.white : colors.ink, fontSize: 12, lineHeight: 18 }}>{item.message}</Text>
            <Text style={{ color: mine ? '#D5E5DD' : colors.muted, fontSize: 9, marginTop: 5 }}>{new Date(item.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text>
          </View>
        </View>;
      }) : <EmptyState title="Start the conversation" body="Ask a question or coordinate the service or delivery here." />}
    </ScrollView>
    <View style={{ paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <TextInput value={draft} onChangeText={setDraft} placeholder="Write a message…" placeholderTextColor={colors.muted} multiline maxLength={2000}
          style={{ flex: 1, minHeight: 44, maxHeight: 110, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, color: colors.ink, fontSize: 12 }} />
        <ActionButton title={sending ? '…' : 'Send'} onPress={send} disabled={sending || !draft.trim()} />
      </View>
    </View>
  </View>;
}

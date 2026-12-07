import React, { useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { getBookings, getProductOrders } from '../api';
import { Card, ChoiceChips, EmptyState, PageHero, SectionTitle } from '../components';
import { colors } from '../theme';

const filters = ['All', 'Services', 'Products', 'Current', 'Past'];
const money = (value) => '₦' + Number(value || 0).toLocaleString();
const finished = new Set(['PAID','DELIVERED','CANCELLED','DECLINED','DEMO_ONLY']);
function timestamp(value) {
  if (typeof value === 'number') return value;
  const parsed = new Date(value || '').getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function TransactionsScreen({ role, onBack }) {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  async function refresh() {
    setLoading(true);
    try {
      const [bookings, orders] = await Promise.all([getBookings(), getProductOrders()]);
      const activity = [
        ...bookings.map((item) => ({ ...item, kind: 'Services', amount: item.price, dateTime: item.createdAt, counterparty: item.provider })),
        ...orders.map((item) => ({ ...item, kind: 'Products', amount: item.price, dateTime: item.createdAt, counterparty: role === 'SELLER' ? 'Buyer' : 'Seller' }))
      ].sort((a, b) => timestamp(b.dateTime) - timestamp(a.dateTime));
      setItems(activity); setMessage('');
    } catch (error) { setMessage(error.message || 'Transactions are not available right now.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { refresh(); }, []);
  const visible = useMemo(() => items.filter((item) => {
    if (filter === 'Services' || filter === 'Products') return item.kind === filter;
    if (filter === 'Current') return !finished.has(item.status);
    if (filter === 'Past') return finished.has(item.status);
    return true;
  }), [items, filter]);
  const currentCount = items.filter((item) => !finished.has(item.status)).length;
  const pastCount = items.length - currentCount;

  return <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 16, paddingBottom: 28 }}
    refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.green} />}>
    <PageHero title="Transactions" subtitle="Follow current and previous service requests and product orders." onBack={onBack} />
    <View style={{ flexDirection: 'row', gap: 9, marginBottom: 12 }}>
      <Card style={{ flex: 1, alignItems: 'center', marginBottom: 0 }}><Text style={{ color: colors.green, fontSize: 20, fontWeight: '900' }}>{currentCount}</Text><Text style={{ color: colors.muted, fontSize: 9 }}>Current</Text></Card>
      <Card style={{ flex: 1, alignItems: 'center', marginBottom: 0 }}><Text style={{ color: colors.green, fontSize: 20, fontWeight: '900' }}>{pastCount}</Text><Text style={{ color: colors.muted, fontSize: 9 }}>Past</Text></Card>
    </View>
    <SectionTitle title="Activity" />
    <ChoiceChips options={filters} value={filter} onChange={setFilter} />
    {message ? <Text style={{ color: colors.red, fontSize: 11, lineHeight: 16, marginVertical: 8 }}>{message}</Text> : null}
    {loading ? <EmptyState title="Loading transactions" body="Getting your latest activity…" loading /> : visible.length ? visible.map((item) => <Card key={`${item.kind}-${item.id}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ flex: 1, color: colors.ink, fontSize: 13, fontWeight: '900' }}>{item.title}</Text>
        <Text style={{ color: colors.green, fontSize: 12, fontWeight: '900' }}>{money(item.amount)}</Text>
      </View>
      <Text style={{ color: colors.muted, fontSize: 10, marginTop: 5 }}>{item.kind} · {role === 'SELLER' ? 'Seller' : 'Buyer'} · {item.counterparty || 'VAYRO participant'}</Text>
      <Text style={{ color: colors.green2, fontSize: 10, fontWeight: '900', marginTop: 7 }}>Status: {String(item.status || '').replaceAll('_',' ')}</Text>
      {item.paymentMethod ? <Text style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>Payment: {String(item.paymentMethod).replaceAll('_',' ')}</Text> : null}
      {item.paymentStatus ? <Text style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>Online payment: {String(item.paymentStatus).replaceAll('_',' ')}</Text> : null}
      {item.isDemo ? <Text style={{ color: colors.amber, fontSize: 9, fontWeight: '800', marginTop: 5 }}>DEMO ONLY · no real transaction</Text> : null}
      {item.dateTime ? <Text style={{ color: colors.muted, fontSize: 9, marginTop: 6 }}>{new Date(timestamp(item.dateTime)).toLocaleString()}</Text> : null}
    </Card>) : <EmptyState title="No activity in this view" body={items.length ? 'Try another filter to see more of your history.' : 'Bookings and orders linked to your account will appear here.'} action="Refresh" onAction={refresh} />}
  </ScrollView>;
}

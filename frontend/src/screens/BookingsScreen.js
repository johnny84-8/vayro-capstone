import React, { useEffect, useMemo, useState } from 'react';
import { Linking, RefreshControl, ScrollView, Text, View } from 'react-native';
import { getBookings, initializePayment, updateBooking, verifyPayment } from '../api';
import { ActionButton, Card, ChoiceChips, EmptyState, Field, PageHero, SectionTitle, SheetModal, StarPicker } from '../components';
import { colors } from '../theme';

const filters = ['All', 'Upcoming', 'Completed', 'Cancelled'];
const labels = {
  PENDING: 'Waiting for provider', CONFIRMED: 'Confirmed · not paid yet', IN_PROGRESS: 'Provider is on the way or working',
  AWAITING_CUSTOMER_CONFIRMATION: 'Waiting for your completion confirmation', AWAITING_PAYMENT: 'Work confirmed · awaiting payment',
  PAYMENT_FAILED: 'Payment needs retry', PAID: 'Completed and paid', CANCELLED: 'Cancelled', DECLINED: 'Declined by provider'
};
const money = (value) => '₦' + Number(value || 0).toLocaleString();
function matchesFilter(booking, filter) {
  if (filter === 'Upcoming') return ['PENDING','CONFIRMED','IN_PROGRESS','AWAITING_CUSTOMER_CONFIRMATION'].includes(booking.status);
  if (filter === 'Completed') return ['AWAITING_PAYMENT','PAYMENT_FAILED','PAID'].includes(booking.status);
  if (filter === 'Cancelled') return ['CANCELLED','DECLINED'].includes(booking.status);
  return true;
}

export default function BookingsScreen({ role, onBack, onChat }) {
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [agreedPrices, setAgreedPrices] = useState({});
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const isProvider = ['PROVIDER', 'SELLER'].includes(role);
  async function refresh() {
    setLoading(true);
    try { setBookings(await getBookings()); setMessage(''); }
    catch { setMessage('Bookings are not available right now. Check your connection and try again.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);
  const visible = useMemo(() => bookings.filter((item) => matchesFilter(item, filter)), [bookings, filter]);

  async function changeStatus(booking, status, agreedPrice) {
    if (status === 'CONFIRMED' && booking.priceNegotiable) {
      const value = Number(agreedPrice);
      if (!Number.isFinite(value) || value < Number(booking.priceMin) || value > Number(booking.priceMax)) {
        setMessage(`Enter an agreed price from ${money(booking.priceMin)} to ${money(booking.priceMax)}.`);
        return;
      }
    }
    setBusyId(String(booking.id));
    try {
      const changes = { status };
      if (status === 'CONFIRMED' && booking.priceNegotiable) changes.price = Number(agreedPrice);
      const saved = await updateBooking(booking.id, changes);
      setBookings((old) => old.map((item) => String(item.id) === String(saved.id) ? saved : item));
      setMessage('');
    } catch (error) { setMessage(error.message); }
    finally { setBusyId(null); }
  }
  async function startPayment(booking, channel) {
    setBusyId(String(booking.id));
    try {
      const payment = await initializePayment({ relatedType: 'SERVICE_BOOKING', relatedId: booking.id, channel });
      setBookings((old) => old.map((item) => String(item.id) === String(booking.id)
        ? { ...item, paymentReference: payment.reference, paymentStatus: 'PENDING' } : item));
      setMessage('Secure checkout opened. Return to VAYRO after payment, then verify the result.');
      await Linking.openURL(payment.authorizationUrl);
    } catch (error) { setMessage(error.message); }
    finally { setBusyId(null); }
  }
  async function verifyBookingPayment(booking) {
    const reference = booking.paymentReference;
    if (!reference) return;
    setBusyId(String(booking.id));
    try {
      const result = await verifyPayment(reference);
      if (['PAID','REFUND_PENDING','REFUND_FAILED'].includes(result.status)) await refresh();
      else {
        setBookings((old) => old.map((item) => String(item.id) === String(booking.id) ? { ...item, paymentStatus: result.status } : item));
        setMessage(result.status === 'PENDING' ? 'Payment is still processing. Check again shortly.' : 'Payment was not completed. You can retry it.');
      }
      if (result.status === 'REFUND_PENDING') setMessage('The payment arrived after cancellation. Paystack accepted the refund request and is processing it.');
      if (result.status === 'REFUND_FAILED') setMessage('The payment arrived after cancellation, but its refund needs manual follow-up. Keep the payment reference for the VAYRO team.');
    } catch (error) { setMessage(error.message); }
    finally { setBusyId(null); }
  }
  async function submitReview() {
    if (!reviewTarget) return;
    setBusyId(String(reviewTarget.id));
    try {
      const saved = await updateBooking(reviewTarget.id, { rating: reviewRating, comment: reviewComment });
      setBookings((old) => old.map((item) => String(item.id) === String(saved.id) ? saved : item));
      setReviewTarget(null); setReviewComment(''); setMessage('Thanks for rating the service.');
    } catch (error) { setMessage(error.message); }
    finally { setBusyId(null); }
  }

  return <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 16, paddingBottom: 28 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.green} />}>
    <PageHero title="My bookings" subtitle="Your service requests and their latest status." onBack={onBack} />
    <ChoiceChips options={filters} value={filter} onChange={setFilter} />
    {message ? <Text style={{ color: colors.red, fontSize: 11, lineHeight: 16, marginVertical: 8 }}>{message}</Text> : null}
    {loading ? <EmptyState title="Loading bookings" body="Getting your latest requests…" loading /> : visible.length ? visible.map((booking) => <Card key={String(booking.id)}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ flex: 1, color: colors.ink, fontSize: 14, fontWeight: '900' }}>{booking.title}</Text>
        <Text style={{ color: colors.green, fontSize: 12, fontWeight: '900', textAlign: 'right' }}>
          {booking.priceNegotiable && booking.status === 'PENDING' ? `${money(booking.priceMin)}–${money(booking.priceMax)} · negotiable` : money(booking.price)}
        </Text>
      </View>
      <Text style={{ color: colors.muted, fontSize: 10, marginTop: 6 }}>{booking.provider || 'Service provider'} · {booking.date} at {booking.time}</Text>
      <Text style={{ color: colors.green2, backgroundColor: colors.paleGreen, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 6, alignSelf: 'flex-start', overflow: 'hidden', marginTop: 10, fontSize: 10, fontWeight: '900' }}>{labels[booking.status] || booking.status}</Text>
      {booking.paymentMethod ? <Text style={{ color: colors.muted, fontSize: 10, marginTop: 8 }}>Paid by {booking.paymentMethod}</Text> : null}
      {isProvider && booking.status === 'PENDING' && booking.priceNegotiable ? <Field label={`Agreed price (₦) · ${money(booking.priceMin)} to ${money(booking.priceMax)}`} value={agreedPrices[String(booking.id)] || ''} onChangeText={(value) => setAgreedPrices((old) => ({ ...old, [String(booking.id)]: value }))} placeholder="Enter the amount you agreed on" keyboardType="numeric" /> : null}
      {isProvider && booking.status === 'PENDING' ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <ActionButton title={busyId === String(booking.id) ? 'Saving…' : 'Accept'} onPress={() => changeStatus(booking, 'CONFIRMED', agreedPrices[String(booking.id)])} disabled={Boolean(busyId) || (booking.priceNegotiable && !agreedPrices[String(booking.id)])} style={{ flex: 1 }} />
        <ActionButton title="Decline" variant="outline" onPress={() => changeStatus(booking, 'DECLINED')} disabled={Boolean(busyId)} style={{ flex: 1 }} />
      </View> : null}
      {isProvider && booking.status === 'CONFIRMED' ? <ActionButton title="Provider on the way / start work" onPress={() => changeStatus(booking, 'IN_PROGRESS')} disabled={Boolean(busyId)} style={{ marginTop: 12 }} /> : null}
      {isProvider && booking.status === 'IN_PROGRESS' ? <ActionButton title="Mark work complete" onPress={() => changeStatus(booking, 'AWAITING_CUSTOMER_CONFIRMATION')} disabled={Boolean(busyId)} style={{ marginTop: 12 }} /> : null}
      {onChat && ['CONFIRMED','IN_PROGRESS','AWAITING_CUSTOMER_CONFIRMATION','AWAITING_PAYMENT','PAYMENT_FAILED','PAID'].includes(booking.status) ? <ActionButton
        title={isProvider ? 'Message buyer' : 'Message provider'} variant="outline" onPress={() => onChat({ relatedType: 'SERVICE_BOOKING', relatedId: booking.id, title: booking.title, participant: booking.provider, backScreen: 'Bookings' })} style={{ marginTop: 10 }} /> : null}
      {!isProvider && ['PENDING','CONFIRMED'].includes(booking.status) ? <ActionButton title="Cancel booking" variant="outline" onPress={() => changeStatus(booking, 'CANCELLED')} disabled={Boolean(busyId)} style={{ marginTop: 12 }} /> : null}
      {!isProvider && booking.status === 'AWAITING_CUSTOMER_CONFIRMATION' ? <ActionButton title="Confirm work is complete" onPress={() => changeStatus(booking, 'AWAITING_PAYMENT')} disabled={Boolean(busyId)} style={{ marginTop: 12 }} /> : null}
      {!isProvider && ['AWAITING_PAYMENT','PAYMENT_FAILED'].includes(booking.status) ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <ActionButton title="Pay by card" onPress={() => startPayment(booking, 'card')} disabled={Boolean(busyId)} style={{ flex: 1 }} />
        <ActionButton title="Bank transfer" variant="outline" onPress={() => startPayment(booking, 'bank_transfer')} disabled={Boolean(busyId)} style={{ flex: 1 }} />
      </View> : null}
      {!isProvider && booking.status === 'AWAITING_PAYMENT' && booking.paymentReference && booking.paymentStatus === 'PENDING' ? <ActionButton title={busyId === String(booking.id) ? 'Checking…' : 'I paid · verify payment'} variant="outline" onPress={() => verifyBookingPayment(booking)} disabled={Boolean(busyId)} style={{ marginTop: 8 }} /> : null}
      {!isProvider && booking.status === 'PAID' && !booking.reviewed ? <ActionButton title="Rate this service" variant="outline" onPress={() => { setReviewTarget(booking); setReviewRating(5); }} style={{ marginTop: 12 }} /> : null}
      {booking.reviewed ? <Text style={{ color: colors.muted, fontSize: 10, marginTop: 8 }}>Your rating: {'★'.repeat(Number(booking.rating) || 0)} · {booking.rating}/5</Text> : null}
    </Card>) : <EmptyState title="No bookings here yet" body={filter === 'All' ? 'Your service requests will appear here after you book.' : 'There are no bookings in this section.'} action="Refresh" onAction={refresh} />}
    <SheetModal visible={Boolean(reviewTarget)} title="Rate your service" onClose={() => setReviewTarget(null)}>
      {reviewTarget ? <>
        <Text style={{ color: colors.muted, fontSize: 11 }}>How was {reviewTarget.title}?</Text>
        <StarPicker value={reviewRating} onChange={setReviewRating} />
        <Field label="Comment (optional)" value={reviewComment} onChangeText={setReviewComment} placeholder="Share a helpful detail" multiline />
        <ActionButton title={busyId === String(reviewTarget.id) ? 'Saving…' : 'Submit rating'} onPress={submitReview} disabled={Boolean(busyId)} />
      </> : null}
    </SheetModal>
  </ScrollView>;
}

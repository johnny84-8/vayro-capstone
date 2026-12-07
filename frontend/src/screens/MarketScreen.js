import React, { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { createProduct, createProductOrder, getProductOrders, getProducts, initializePayment, reviewProductOrder, updateProductOrder, verifyPayment } from '../api';
import { ActionButton, Card, ChoiceChips, EmptyState, Field, PageHero, SectionTitle, SheetModal, StarPicker } from '../components';
import { colors } from '../theme';

const blankProduct = { title: '', category: '', description: '', price: '', location: '' };
const methods = ['Card', 'Bank transfer', 'Pay on delivery'];
const money = (value) => '₦' + Number(value || 0).toLocaleString();

export default function MarketScreen({ profile, onBack, onProfile }) {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [showListing, setShowListing] = useState(false);
  const [draft, setDraft] = useState(blankProduct);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [method, setMethod] = useState('Card');
  const [saving, setSaving] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const setField = (key, value) => setDraft((old) => ({ ...old, [key]: value }));

  async function refresh() {
    setLoading(true);
    try { const [productData, orderData] = await Promise.all([getProducts(), getProductOrders()]); setProducts(productData); setOrders(orderData); setMessage(''); }
    catch { setMessage('Products are not available right now. Check your connection and try again.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);

  async function publishProduct() {
    if (!draft.title.trim() || !draft.category.trim() || !draft.description.trim() || !draft.location.trim() || Number(draft.price) <= 0) {
      setMessage('Complete each field and enter a price above zero.'); return;
    }
    setSaving(true);
    try {
      const saved = await createProduct({ ...draft, price: Number(draft.price), sellerName: profile.displayName || 'VAYRO seller' });
      setProducts((old) => [saved, ...old]); setDraft(blankProduct); setShowListing(false); setMessage('Your product is listed.');
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }
  async function changeOrder(order, status) {
    setSaving(true);
    try {
      const saved = await updateProductOrder(order.id, { status });
      setOrders((old) => old.map((item) => String(item.id) === String(saved.id) ? saved : item));
      setMessage('');
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  async function placeOrder() {
    if (!selectedProduct) return;
    setSaving(true);
    const paymentMethod = { Card: 'CARD', 'Bank transfer': 'BANK_TRANSFER', 'Pay on delivery': 'PAY_ON_DELIVERY' }[method];
    try {
      const order = await createProductOrder({ productId: selectedProduct.id, paymentMethod });
      setOrders((old) => [order, ...old]);
      setSelectedProduct(null);
      if (order.isDemo) Alert.alert('Demo order saved', 'This sample is for testing only. No item will be delivered and no payment was made.');
      else Alert.alert('Request sent', 'The Seller can accept or decline your order. You can message the Seller after acceptance.');
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  async function startPayment(order, channel) {
    setSaving(true);
    try {
      const payment = await initializePayment({ relatedType: 'PRODUCT_ORDER', relatedId: order.id, channel });
      setOrders((old) => old.map((item) => String(item.id) === String(order.id)
        ? { ...item, paymentReference: payment.reference, paymentStatus: 'PENDING' } : item));
      setMessage('Secure checkout opened. Return to VAYRO after payment, then verify the result.');
      await Linking.openURL(payment.authorizationUrl);
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  async function verifyOrderPayment(order) {
    if (!order.paymentReference) return;
    setSaving(true);
    try {
      const result = await verifyPayment(order.paymentReference);
      if (result.status === 'PAID' || result.status === 'REFUND_PENDING' || result.status === 'REFUND_FAILED') await refresh();
      else {
        setOrders((old) => old.map((item) => String(item.id) === String(order.id) ? { ...item, paymentStatus: result.status } : item));
        setMessage(result.status === 'PENDING' ? 'Payment is still processing. Check again shortly.' : 'Payment was not completed. You can retry it.');
      }
      if (result.status === 'REFUND_PENDING') setMessage('The payment arrived after cancellation. Paystack accepted the refund request and is processing it.');
      if (result.status === 'REFUND_FAILED') setMessage('The payment arrived after cancellation, but its refund needs manual follow-up. Keep the payment reference for the VAYRO team.');
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  async function submitReview() {
    if (!reviewTarget) return;
    setSaving(true);
    try {
      await reviewProductOrder(reviewTarget.id, { rating: reviewRating, comment: reviewComment });
      setOrders((old) => old.map((item) => String(item.id) === String(reviewTarget.id) ? { ...item, reviewed: true, rating: reviewRating } : item));
      setReviewTarget(null); setReviewComment(''); setMessage('Thanks for rating the product.');
      setProducts(await getProducts());
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  return <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 16, paddingBottom: 28 }}>
    <PageHero title="Market" subtitle="Browse products from VAYRO sellers." onBack={onBack} />
    {profile.role === 'SELLER' ? <ActionButton title="+ List a product" onPress={() => { setMessage(''); setShowListing(true); }} style={{ marginBottom: 10 }} /> : <ActionButton title="Become a seller" variant="outline" onPress={onProfile} style={{ marginBottom: 10 }} />}
    <SectionTitle title="Products" />
    {message ? <Text style={{ color: message.includes('listed') ? colors.green2 : colors.red, fontSize: 11, lineHeight: 16, marginVertical: 8 }}>{message}</Text> : null}
    {products.some((product) => product.isDemo) ? <Card style={{ backgroundColor: colors.paleGreen }}>
      <Text style={{ color: colors.green2, fontSize: 11, fontWeight: '900' }}>SAMPLE LISTINGS</Text>
      <Text style={{ color: colors.ink, fontSize: 10, lineHeight: 15, marginTop: 4 }}>These examples help demonstrate VAYRO. They are not real items for sale and will not be delivered.</Text>
    </Card> : null}
    {loading ? <EmptyState title="Loading products" body="Getting current listings…" loading /> : products.length ? products.map((product) => <Card key={String(product.id)}>
      {product.isDemo ? <Text style={{ color: colors.green2, fontSize: 9, fontWeight: '900', marginBottom: 6 }}>DEMO SAMPLE</Text> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><Text style={{ color: colors.ink, fontSize: 14, fontWeight: '900', flex: 1 }}>{product.title}</Text><Text style={{ color: colors.green, fontSize: 13, fontWeight: '900' }}>{money(product.price)}</Text></View>
      <Text style={{ color: colors.muted, fontSize: 10, marginTop: 5 }}>{product.category} · {product.location} · {product.sellerName || 'VAYRO seller'}</Text>
      <Text style={{ color: colors.amber, fontSize: 11, fontWeight: '900', marginTop: 6 }}>{product.reviewCount ? `★ ${Number(product.averageRating).toFixed(1)} · ${product.reviewCount} rating${product.reviewCount === 1 ? '' : 's'}` : '☆☆☆☆☆ · No ratings yet'}</Text>
      <Text style={{ color: colors.ink, fontSize: 11, lineHeight: 16, marginTop: 8 }}>{product.description}</Text>
      <ActionButton title="Choose product" onPress={() => { setSelectedProduct(product); setMethod('Card'); }} style={{ marginTop: 12 }} />
    </Card>) : <EmptyState title="No products listed yet" body={message || 'Products will appear here when sellers publish them.'} action="Refresh" onAction={refresh} />}
    <SectionTitle title="My orders" />
    {orders.length ? orders.map((order) => <Card key={String(order.id)}>
      <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '900' }}>{order.title}</Text>
      <Text style={{ color: colors.muted, fontSize: 10, marginTop: 5 }}>{money(order.price)} · {String(order.paymentMethod).replaceAll('_',' ')}</Text>
      <Text style={{ color: colors.green2, fontSize: 10, fontWeight: '900', marginTop: 7 }}>Status: {String(order.status).replaceAll('_',' ')}</Text>
      {order.paymentStatus ? <Text style={{ color: colors.muted, fontSize: 10, marginTop: 5 }}>Online payment: {String(order.paymentStatus).replaceAll('_',' ')}</Text> : null}
      {order.refundStatus ? <Text style={{ color: colors.amber, fontSize: 10, fontWeight: '800', marginTop: 5 }}>Refund: {String(order.refundStatus).replaceAll('_',' ')}</Text> : null}
      {order.isDemo ? <Text style={{ color: colors.muted, fontSize: 10, lineHeight: 14, marginTop: 5 }}>Demo order for presentation only; it will not be fulfilled.</Text> : null}
      {profile.role === 'SELLER' && order.status === 'PENDING_SELLER' ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <ActionButton title="Accept order" onPress={() => changeOrder(order, 'ACCEPTED')} disabled={saving} style={{ flex: 1 }} />
        <ActionButton title="Decline" variant="outline" onPress={() => changeOrder(order, 'DECLINED')} disabled={saving} style={{ flex: 1 }} />
      </View> : null}
      {profile.role === 'SELLER' && ['PAY_ON_DELIVERY','PAID'].includes(order.status) ? <ActionButton title="Mark in transit" onPress={() => changeOrder(order, 'IN_TRANSIT')} disabled={saving} style={{ marginTop: 10 }} /> : null}
      {profile.role === 'SELLER' && order.status === 'IN_TRANSIT' ? <ActionButton title="Mark delivered" onPress={() => changeOrder(order, 'DELIVERED')} disabled={saving} style={{ marginTop: 10 }} /> : null}
      {profile.role === 'SELLER' && ['AWAITING_PAYMENT','PAY_ON_DELIVERY','PAID'].includes(order.status) && !order.isDemo ? <ActionButton title="Message buyer" variant="outline" onPress={() => onChat({ relatedType: 'PRODUCT_ORDER', relatedId: order.id, title: order.title, participant: 'Buyer', backScreen: 'Market' })} style={{ marginTop: 8 }} /> : null}
      {profile.role !== 'SELLER' && ['AWAITING_PAYMENT','PAY_ON_DELIVERY','PAID','IN_TRANSIT','DELIVERED'].includes(order.status) && !order.isDemo ? <ActionButton title="Message seller" variant="outline" onPress={() => onChat({ relatedType: 'PRODUCT_ORDER', relatedId: order.id, title: order.title, participant: 'Seller', backScreen: 'Market' })} style={{ marginTop: 8 }} /> : null}
      {profile.role !== 'SELLER' && order.status === 'AWAITING_PAYMENT' ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <ActionButton title="Pay by card" onPress={() => startPayment(order, 'card')} disabled={saving} style={{ flex: 1 }} />
        <ActionButton title="Bank transfer" variant="outline" onPress={() => startPayment(order, 'bank_transfer')} disabled={saving} style={{ flex: 1 }} />
      </View> : null}
      {profile.role !== 'SELLER' && order.status === 'AWAITING_PAYMENT' && order.paymentReference && order.paymentStatus === 'PENDING' ? <ActionButton title={saving ? 'Checking…' : 'I paid · verify payment'} variant="outline" onPress={() => verifyOrderPayment(order)} disabled={saving} style={{ marginTop: 8 }} /> : null}
      {profile.role !== 'SELLER' && order.status === 'DELIVERED' && !order.reviewed && !order.isDemo ? <ActionButton title="Rate this product" variant="outline" onPress={() => { setReviewTarget(order); setReviewRating(5); }} style={{ marginTop: 8 }} /> : null}
      {order.reviewed ? <Text style={{ color: colors.amber, fontSize: 10, marginTop: 8 }}>Your rating: {'★'.repeat(Number(order.rating) || 0)} · {order.rating}/5</Text> : null}
      {profile.role !== 'SELLER' && ['PENDING_SELLER','AWAITING_PAYMENT','PAY_ON_DELIVERY','DEMO_ONLY'].includes(order.status) && !order.isDemo ? <ActionButton title="Cancel order" variant="outline" onPress={() => changeOrder(order, 'CANCELLED')} disabled={saving} style={{ marginTop: 10 }} /> : null}
      {profile.role === 'SELLER' && ['PENDING_SELLER','AWAITING_PAYMENT','PAY_ON_DELIVERY','PAID'].includes(order.status) && !order.isDemo ? <ActionButton title="Cancel order" variant="outline" onPress={() => changeOrder(order, 'CANCELLED')} disabled={saving} style={{ marginTop: 8 }} /> : null}
    </Card>) : <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 14 }}>Your product orders will appear here.</Text>}
    <Card>
      <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '900' }}>Market payment choices</Text>
      <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 5 }}>Choose card, bank transfer, or Pay on Delivery for a product order.</Text>
    </Card>

    <SheetModal visible={showListing} title="List a product" onClose={() => setShowListing(false)}>
      <Field label="Product name" value={draft.title} onChangeText={(v) => setField('title', v)} placeholder="What are you selling?" />
      <Field label="Category" value={draft.category} onChangeText={(v) => setField('category', v)} placeholder="e.g. Clothing" />
      <Field label="Description" value={draft.description} onChangeText={(v) => setField('description', v)} placeholder="Describe the product" multiline />
      <Field label="Fixed price (₦)" value={draft.price} onChangeText={(v) => setField('price', v)} placeholder="Price" keyboardType="numeric" />
      <Field label="Location" value={draft.location} onChangeText={(v) => setField('location', v)} placeholder="City or area" />
      <ActionButton title={saving ? 'Saving…' : 'Publish product'} onPress={publishProduct} disabled={saving} />
    </SheetModal>
    <SheetModal visible={Boolean(selectedProduct)} title="Choose payment" onClose={() => setSelectedProduct(null)}>
      {selectedProduct ? <>
        <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '900' }}>{selectedProduct.title} · {money(selectedProduct.price)}</Text>
        <ChoiceChips options={methods} value={method} onChange={setMethod} />
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16, marginBottom: 12 }}>{selectedProduct.isDemo ? 'This sample can save a Buyer-side test order, but no item will be delivered or charged.' : 'The Seller receives your request first. After acceptance, you can chat with them and pay online or use Pay on Delivery.'}</Text>
        <ActionButton title={saving ? 'Sending…' : selectedProduct.isDemo ? 'Save demo order' : 'Request product'} onPress={placeOrder} disabled={saving} />
      </> : null}
    </SheetModal>
    <SheetModal visible={Boolean(reviewTarget)} title="Rate this product" onClose={() => setReviewTarget(null)}>
      {reviewTarget ? <>
        <Text style={{ color: colors.muted, fontSize: 11 }}>How was {reviewTarget.title}?</Text>
        <StarPicker value={reviewRating} onChange={setReviewRating} />
        <Field label="Comment (optional)" value={reviewComment} onChangeText={setReviewComment} placeholder="Share a helpful detail" multiline />
        <ActionButton title={saving ? 'Saving…' : 'Submit rating'} onPress={submitReview} disabled={saving} />
      </> : null}
    </SheetModal>
  </ScrollView>;
}

import { Platform } from 'react-native';

const localWebPreview = Platform.OS === 'web' && typeof window !== 'undefined'
  && ['localhost','127.0.0.1'].includes(window.location.hostname);
const defaultBase = Platform.OS === 'android'
  ? 'http://10.0.2.2:3210'
  : Platform.OS === 'web' && !localWebPreview ? '' : 'http://127.0.0.1:3210';
const API_BASE = (process.env.EXPO_PUBLIC_API_URL || defaultBase).replace(/\/$/, '');
let authToken = '';

export const setAuthToken = (token) => { authToken = token || ''; };

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(authToken ? { Authorization: 'Bearer ' + authToken } : {}), ...(options.headers || {}) };
  let response;
  try {
    response = await fetch(API_BASE + path, { ...options, headers });
  } catch {
    throw new Error('VAYRO could not reach the server. Start the backend and try again.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || result.message || 'Something went wrong. Please try again.');
    error.status = response.status;
    throw error;
  }
  return result;
}

export const registerAccount = (account) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(account) });
export const loginAccount = (credentials) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(credentials) });
export const getCurrentAccount = () => request('/api/auth/me');
export const updateAccountProfile = (profile) => request('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(profile) });
export const logoutAccount = () => request('/api/auth/logout', { method: 'POST' });

export const getServices = () => request('/api/services');
export const createService = (service) => request('/api/services', {
  method: 'POST', body: JSON.stringify(service)
});
export const getBookings = () => request('/api/bookings');
export const createBooking = (booking) => request('/api/bookings', {
  method: 'POST', body: JSON.stringify(booking)
});
export const updateBooking = (id, changes) => request('/api/bookings/' + encodeURIComponent(id), {
  method: 'PATCH', body: JSON.stringify(changes)
});
export const getEvents = () => request('/api/events');
export const createEvent = (event) => request('/api/events', {
  method: 'POST', body: JSON.stringify(event)
});
export const getProducts = () => request('/api/products');
export const createProduct = (product) => request('/api/products', {
  method: 'POST', body: JSON.stringify(product)
});
export const createProductOrder = (order) => request('/api/product-orders', {
  method: 'POST', body: JSON.stringify(order)
});
export const getOpportunities = () => request('/api/opportunities');
export const createOpportunity = (opportunity) => request('/api/opportunities', {
  method: 'POST', body: JSON.stringify(opportunity)
});
export const getProductOrders = () => request('/api/product-orders');
export const updateProductOrder = (id, changes) => request('/api/product-orders/' + encodeURIComponent(id), {
  method: 'PATCH', body: JSON.stringify(changes)
});
export const reviewProductOrder = (id, review) => request('/api/product-orders/' + encodeURIComponent(id) + '/review', {
  method: 'POST', body: JSON.stringify(review)
});
export const getConversationMessages = (relatedType, relatedId) => {
  const path = relatedType === 'SERVICE_BOOKING' ? 'service-bookings' : 'product-orders';
  return request('/api/conversations/' + path + '/' + encodeURIComponent(relatedId) + '/messages');
};
export const sendConversationMessage = (relatedType, relatedId, message) => {
  const path = relatedType === 'SERVICE_BOOKING' ? 'service-bookings' : 'product-orders';
  return request('/api/conversations/' + path + '/' + encodeURIComponent(relatedId) + '/messages', {
    method: 'POST', body: JSON.stringify({ message })
  });
};
export const initializePayment = (payment) => request('/api/payments/initialize', {
  method: 'POST', body: JSON.stringify(payment)
});
export const verifyPayment = (reference) => request('/api/payments/verify', {
  method: 'POST', body: JSON.stringify({ reference })
});

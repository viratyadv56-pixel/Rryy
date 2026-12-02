import { useCallback, useEffect, useState } from 'react';
import { LogOut, MapPin, Package, Plus, Shield, Trash2, Truck, User } from 'lucide-react';
import { useCustomerAuth } from '../context/AuthContext';
import {
  apiCancelCustomerOrder,
  apiChangeCustomerPassword,
  apiFetchCustomerOrders,
  apiUpdateCustomerAddresses,
  apiUpdateCustomerProfile,
} from '../services/apiClient';
import type { OrderRecord, SavedAddress } from '../types/zevrn';
import { formatINR } from '../utils/commerce';

interface AccountPageProps {
  onGoSignIn: () => void;
  onTrackOrder: (orderId: string) => void;
  onOrdersMutated: () => Promise<void>;
}

export function AccountPage({ onGoSignIn, onTrackOrder, onOrdersMutated }: AccountPageProps) {
  const { customer, authLoading, logoutCustomer, setCustomerState } = useCustomerAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [tab, setTab] = useState<'orders' | 'profile' | 'addresses' | 'security'>('orders');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Profile form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  // Address form
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrHouse, setAddrHouse] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPincode, setAddrPincode] = useState('');

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const loadOrders = useCallback(async () => {
    if (!customer) return;
    setLoadingOrders(true);
    try {
      const res = await apiFetchCustomerOrders();
      setOrders(res.orders);
    } catch {
      setOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  }, [customer]);

  useEffect(() => {
    if (customer) {
      setFullName(customer.fullName);
      setPhone(customer.phone);
      void loadOrders();
    }
  }, [customer, loadOrders]);

  if (authLoading) {
    return (
      <main className="max-w-5xl mx-auto px-4 py-16 text-center text-sm text-[#747C6D]">
        Loading account...
      </main>
    );
  }

  if (!customer) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16 text-center space-y-4 zevrn-page-enter">
        <h1 className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
          Sign in to view your account
        </h1>
        <p className="text-sm text-[#747C6D] dark:text-[#A5AA91]">
          Manage saved addresses, inspect order history, or cancel pending Cash on Delivery orders.
        </p>
        <button
          type="button"
          onClick={onGoSignIn}
          className="px-7 py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
        >
          Go to Sign In
        </button>
      </main>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await apiUpdateCustomerProfile({ fullName, phone });
      setCustomerState(res.customer);
      setFeedback('Profile details updated.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update profile.');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const address: Omit<SavedAddress, 'id'> = {
        label: addrLabel,
        fullName: customer.fullName,
        phone: customer.phone,
        houseNo: addrHouse,
        street: addrStreet,
        city: addrCity,
        state: addrState,
        pincode: addrPincode,
        isDefault: customer.addresses.length === 0,
      };
      const res = await apiUpdateCustomerAddresses({ action: 'save', address });
      setCustomerState(res.customer);
      setAddrHouse('');
      setAddrStreet('');
      setAddrCity('');
      setAddrState('');
      setAddrPincode('');
      setFeedback('Delivery address saved.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save address.');
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    const res = await apiUpdateCustomerAddresses({ action: 'delete', addressId });
    setCustomerState(res.customer);
  };

  const handleCancelOrder = async (orderId: string) => {
    setFeedback(null);
    try {
      await apiCancelCustomerOrder(orderId);
      await loadOrders();
      await onOrdersMutated();
      setFeedback(`Order ${orderId} cancelled and inventory restored.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not cancel order.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiChangeCustomerPassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setFeedback('Password updated cleanly.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update password.');
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 pb-24 md:pb-16 space-y-8 zevrn-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#D7D1C4] dark:border-[#2D4035]">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#B49A75] font-semibold">
            ZEVRN Member Account
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
            {customer.fullName}
          </h1>
          <p className="text-xs text-[#747C6D] dark:text-[#A5AA91] mt-1">
            {customer.email} · {customer.phone}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void logoutCustomer();
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#172820] dark:border-[#A5AA91] text-[#172820] dark:text-[#F8F6F0] text-xs font-semibold hover:bg-[#172820] hover:text-white transition-colors w-fit"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#172820]/35 dark:border-[#A5AA91]/40 text-xs font-semibold text-[#172820] dark:text-[#F8F6F0]">
          {feedback}
        </div>
      )}

      {/* Account Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#D7D1C4] dark:border-[#2D4035] pb-3">
        {(
          [
            ['orders', `Orders (${orders.length})`, Package],
            ['profile', 'Profile Details', User],
            ['addresses', `Saved Addresses (${customer.addresses.length})`, MapPin],
            ['security', 'Change Password', Shield],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border transition-colors ${
              tab === key
                ? 'bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] border-[#172820] dark:border-[#F8F6F0]'
                : 'bg-[#FFFFFF] dark:bg-[#15231C] border-[#D7D1C4] dark:border-[#2D4035] text-[#252A26] dark:text-[#E8E0D1]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <section className="space-y-4">
          {loadingOrders ? (
            <p className="text-sm text-[#747C6D]">Loading your orders...</p>
          ) : orders.length === 0 ? (
            <div className="p-10 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] text-center text-sm text-[#747C6D]">
              No orders placed yet.
            </div>
          ) : (
            orders.map((order) => {
              const canCancel = ['pending', 'placed', 'confirmed', 'processing'].includes(order.status);
              return (
                <div
                  key={order.orderId}
                  className="p-5 sm:p-6 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D7D1C4] dark:border-[#2D4035] pb-3">
                    <div>
                      <p className="font-mono-num text-sm font-bold text-[#172820] dark:text-[#F8F6F0]">
                        {order.orderId}
                      </p>
                      <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">
                        {new Date(order.createdAt).toLocaleDateString('en-IN')} · COD ({order.codStatus})
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider bg-[#A5AA91]/25 text-[#172820] dark:text-[#F8F6F0] border border-[#A5AA91]/50">
                        {order.status.replace(/_/g, ' ')}
                      </span>
                      <span className="font-mono-num font-bold text-sm text-[#172820] dark:text-[#F8F6F0]">
                        {formatINR(order.total)}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs space-y-1 text-[#252A26]/85 dark:text-[#E8E0D1]">
                    {order.items.map((it, idx) => (
                      <p key={idx}>
                        • {it.name} ({it.size}, {it.color}) × {it.quantity} — {formatINR(it.unitPrice * it.quantity)}
                      </p>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => onTrackOrder(order.orderId)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#172820] dark:border-[#A5AA91] text-[#172820] dark:text-[#F8F6F0] text-xs font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>Track Status</span>
                    </button>
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(order.orderId)}
                        className="px-4 py-2 border border-red-500/40 text-red-700 dark:text-red-400 text-xs font-semibold hover:bg-red-500/10"
                      >
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-lg p-6 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-4"
        >
          <h2 className="font-display text-xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
            Profile Details
          </h2>
          <div>
            <label htmlFor="acc-name" className="block text-xs font-semibold mb-1.5">
              Full Name
            </label>
            <input
              id="acc-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
            />
          </div>
          <div>
            <label htmlFor="acc-phone" className="block text-xs font-semibold mb-1.5">
              Mobile Number
            </label>
            <input
              id="acc-phone"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm font-mono-num"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
          >
            Save Profile
          </button>
        </form>
      )}

      {tab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
              Saved Addresses
            </h2>
            {customer.addresses.length === 0 ? (
              <p className="text-sm text-[#747C6D]">No saved addresses yet.</p>
            ) : (
              customer.addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="p-4 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] flex items-start justify-between gap-3"
                >
                  <div className="text-xs space-y-1">
                    <p className="font-bold uppercase tracking-wider text-[#B49A75]">{addr.label}</p>
                    <p>
                      {addr.houseNo}, {addr.street}
                    </p>
                    <p>
                      {addr.city}, {addr.state} – {addr.pincode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    aria-label="Delete address"
                    className="text-[#747C6D] hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="lg:col-span-6 p-6 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-3"
          >
            <h3 className="font-semibold text-sm flex items-center gap-2 text-[#172820] dark:text-[#F8F6F0]">
              <Plus className="w-4 h-4 text-[#B49A75]" /> Add Delivery Address
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="Label (Home / Studio)"
                className="px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-xs"
              />
              <input
                required
                value={addrHouse}
                onChange={(e) => setAddrHouse(e.target.value)}
                placeholder="House / Flat No."
                className="px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-xs"
              />
            </div>
            <input
              required
              value={addrStreet}
              onChange={(e) => setAddrStreet(e.target.value)}
              placeholder="Street / Locality"
              className="w-full px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-xs"
            />
            <div className="grid grid-cols-3 gap-3">
              <input
                required
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                placeholder="City"
                className="px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-xs"
              />
              <input
                required
                value={addrState}
                onChange={(e) => setAddrState(e.target.value)}
                placeholder="State"
                className="px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-xs"
              />
              <input
                required
                maxLength={6}
                value={addrPincode}
                onChange={(e) => setAddrPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="PIN (6 digits)"
                className="px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-xs font-mono-num"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
            >
              Save Address
            </button>
          </form>
        </div>
      )}

      {tab === 'security' && (
        <form
          onSubmit={handleChangePassword}
          className="max-w-lg p-6 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-4"
        >
          <h2 className="font-display text-xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
            Change Password
          </h2>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 6 characters)"
            className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
          />
          <button
            type="submit"
            className="px-6 py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
          >
            Update Password
          </button>
        </form>
      )}
    </main>
  );
}

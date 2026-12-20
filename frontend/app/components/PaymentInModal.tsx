"use client"

import React, { useState, useEffect } from 'react';
import AppIcon from './AppIcon';
import ReactDOM from 'react-dom';
import { receivePayment, receivePartyPayment, editPayment } from '@/http/sales';
import Toast from './Toast';
import { fetchPartiesByUserId, getPartyBalance } from '@/http/parties';
import { useBankAccounts } from '../hooks/useBankAccounts';

interface PaymentInModalProps {
  isOpen: boolean;
  onClose: () => void;
  partyName: string;
  total: number;
  dueBalance: number;
  receivedAmount?: number; // Add received amount prop
  saleId?: string; // Made optional for party payments
  paymentId?: string; // Add payment ID for edit mode
  onSave?: (data: any) => void;
  showDiscount?: boolean; // New prop to control discount field visibility
  showRemainingAmount?: boolean; // New prop to control remaining amount display
  isEditMode?: boolean; // New prop to enable edit mode
}

const getPaymentTypeOptions = (bankAccounts: any[]) => [
  { value: 'Cash', label: 'Cash' },
  { value: 'Cheque', label: 'Cheque' },
  ...bankAccounts.map(bank => ({
    value: `bank_${bank._id}`,
    label: bank.accountDisplayName
  }))
];

function PaymentTypeDropdown({ value, onChange, bankAccounts }: { value: string; onChange: (val: string) => void; bankAccounts: any[] }) {
  const [open, setOpen] = useState(false);
  const btnRef = React.useRef<HTMLButtonElement>(null);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (!btnRef.current) return;
      if (!(event.target instanceof Node)) return;
      if (!btnRef.current.contains(event.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  React.useEffect(() => {
    if (open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setDropdownStyle({
        position: 'absolute',
        top: rect.bottom + window.scrollY + 6,
        left: rect.left + window.scrollX,
        width: rect.width,
        zIndex: 1000,
        maxHeight: '12rem',
        overflowY: 'auto',
      });
    }
  }, [open]);

  return (
    <div style={{ position: 'relative' }}>
      <button
        ref={btnRef}
        type="button"
        className="w-full px-4 py-2.5 rounded-full bg-white/80 shadow border border-gray-200 text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all group flex items-center justify-between"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open ? 'true' : 'false'}
        style={{ fontWeight: 500, fontSize: 15, minHeight: 44 }}
      >
        <span className="truncate">{getPaymentTypeOptions(bankAccounts).find((o) => o.value === value)?.label || 'Select'}</span>
        <svg className={`w-5 h-5 ml-2 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
      </button>
      {open && (
        <ul
          className="absolute z-[9999] bg-white rounded-xl shadow-lg border border-gray-100 py-1 max-h-60 overflow-auto animate-fadeinup"
          style={{
            top: '110%',
            left: 0,
            width: '100%',
            position: 'absolute',
          }}
          tabIndex={-1}
          role="listbox"
        >
          {getPaymentTypeOptions(bankAccounts).map((opt) => (
            <li
              key={opt.value}
              className={`px-4 py-2 cursor-pointer rounded-lg transition-all hover:bg-blue-50 ${value === opt.value ? 'font-semibold text-blue-600' : 'text-gray-700'}`}
              onMouseDown={e => { e.preventDefault(); onChange(opt.value); setOpen(false); }}
              role="option"
              aria-selected={value === opt.value}
            >
              {opt.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const PaymentInModal: React.FC<PaymentInModalProps> = ({ isOpen, onClose, partyName, total, dueBalance, receivedAmount: initialReceivedAmount, saleId, paymentId, onSave, showDiscount = true, showRemainingAmount = true, isEditMode = false }) => {
  const [paymentType, setPaymentType] = useState('Cash');
  const { bankAccounts } = useBankAccounts();
  const [date, setDate] = useState(() => {
    const today = new Date();
    return today.toISOString().slice(0, 10);
  });
  const [receivedAmount, setReceivedAmount] = useState('');
  const [discount, setDiscount] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'pkr'>('pkr');
  const [calculatedTotal, setCalculatedTotal] = useState(total);
  const [calculatedDueBalance, setCalculatedDueBalance] = useState(dueBalance);
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [partySearch, setPartySearch] = useState(partyName || '');
  const [partySuggestions, setPartySuggestions] = useState<any[]>([]);
  const [showPartyDropdown, setShowPartyDropdown] = useState(false);
  const [selectedParty, setSelectedParty] = useState<any>(null);
  const [partyTotalDue, setPartyTotalDue] = useState<number>(0);
  const [partyGrandTotal, setPartyGrandTotal] = useState<number>(0);
  const [partyOpeningBalance, setPartyOpeningBalance] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const partyInputRef = React.useRef<HTMLInputElement>(null);
  const [dropdownPos, setDropdownPos] = useState<{top: number, left: number, width: number}>({top: 0, left: 0, width: 0});
  const [partyDropdownIndex, setPartyDropdownIndex] = useState(-1);


  useEffect(() => {
    if (isOpen) {
      setPartySearch(partyName || '');
      // If partyName is provided, set it as selected party
      if (partyName) {
        setSelectedParty({ name: partyName, _id: 'temp' });
      } else {
        setSelectedParty(null);
      }
      // Pre-fill received amount with initial received amount or due balance
      if (initialReceivedAmount && initialReceivedAmount > 0) {
        setReceivedAmount(initialReceivedAmount.toString());
      } else if (dueBalance && dueBalance > 0) {
        setReceivedAmount(dueBalance.toString());
      }
    }
  }, [partyName, isOpen, dueBalance, initialReceivedAmount]);

  // Handle edit mode - set date from existing payment data
  useEffect(() => {
    if (isEditMode && isOpen) {
      // For edit mode, we should get the payment data from the backend
      // For now, we'll use the current date, but this should be updated
      // when we have the actual payment data
      const now = new Date();
      setDate(now.toISOString().slice(0, 10));
    }
  }, [isEditMode, isOpen]);

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Fetch parties for suggestions
  useEffect(() => {
    if (!isOpen) return;
    const fetchParties = async () => {
      const token = (typeof window !== 'undefined' && (localStorage.getItem('token') || localStorage.getItem('vypar_auth_token'))) || '';
      if (!token) {
        console.log('No token found');
        setPartySuggestions([]);
        return;
      }
      try {
        console.log('Fetching parties with token:', token.substring(0, 10) + '...');
        const res = await fetchPartiesByUserId(token);
        console.log('Parties API response:', res);
        if (res && res.success && Array.isArray(res.data)) {
          const filteredParties = res.data.filter((p: any) => {
            const type = (p.partyType || '').toLowerCase();
            return type === 'customer' || type === 'both' || !type; // Include parties without type
          });
          console.log('Filtered parties:', filteredParties.length);
          // If no filtered parties, show all parties as fallback
          if (filteredParties.length === 0 && res.data.length > 0) {
            console.log('No customer parties found, showing all parties as fallback');
            setPartySuggestions(res.data);
          } else {
            setPartySuggestions(filteredParties);
          }
        } else {
          console.log('No parties data or invalid response:', res);
          setPartySuggestions([]);
        }
      } catch (error) {
        console.error('Error fetching parties:', error);
        setPartySuggestions([]);
      }
    };
    fetchParties();
  }, [isOpen]);

  const filteredPartySuggestions = partySuggestions.filter(p =>
    !partySearch || p.name.toLowerCase().includes(partySearch.toLowerCase())
  );


  useEffect(() => {
    if (showPartyDropdown) setPartyDropdownIndex(0);
  }, [showPartyDropdown, partySearch]);

  useEffect(() => {
    if (showPartyDropdown && partyInputRef.current) partyInputRef.current.focus();
  }, [showPartyDropdown]);

  // Position dropdown below input
  useEffect(() => {
    if (showPartyDropdown && partyInputRef.current) {
      const rect = partyInputRef.current.getBoundingClientRect();
      setDropdownPos({
        top: rect.bottom + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width
      });
    }
  }, [showPartyDropdown]);

  // Fetch party balance when party is selected
  const fetchPartyBalance = async (party: any) => {
    if (!party || !party._id) return;
    const token = (typeof window !== 'undefined' && (localStorage.getItem('token') || localStorage.getItem('vypar_auth_token'))) || '';
    if (!token) return;
    
    try {
      const balanceData = await getPartyBalance(party._id, token);
      if (balanceData && balanceData.success) {
        // Only set party's opening balance
        setPartyOpeningBalance(balanceData.data.openingBalance || 0);
      }
    } catch (error) {
      console.error('Error fetching party balance:', error);
      setPartyOpeningBalance(0);
    }
  };

  // Reset party balance when modal opens
  useEffect(() => {
    if (isOpen && !isEditMode) {
      setPartyOpeningBalance(0); // Reset opening balance
      // Reset date to current when modal opens (only for new payments)
      const now = new Date();
      setDate(now.toISOString().slice(0, 10));
    }
  }, [isOpen, isEditMode]);


  if (!isOpen) return null;

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setImage(file);
    setImageName(file ? file.name : '');
    if (file) {
      setImagePreview(URL.createObjectURL(file));
    } else {
      setImagePreview(null);
    }
  };

  const handleRemoveImage = () => {
    setImage(null);
    setImagePreview(null);
    setImageName('');
  };

  const handleSave = async () => {
    // Prevent multiple clicks
    if (isLoading) return;
    
    const amount = parseFloat(receivedAmount) || 0;
    const discountAmount = parseFloat(discount) || 0;
    const token = (typeof window !== 'undefined' && (localStorage.getItem('token') || localStorage.getItem('vypar_auth_token'))) || '';
    
    if (!selectedParty) {
      setToast({ message: 'Please select a party', type: 'error' });
      return;
    }
    
    setIsLoading(true);
    try {
      let result;
      
      if (isEditMode && paymentId) {
        // Edit existing payment
        const paymentData = {
          partyName: selectedParty.name,
          amount: amount,
          paymentType,
          paymentDate: date, // Use only date
          description: `Payment edited for ${selectedParty.name}`,
          imageUrl: imagePreview || '',
          discount: discountAmount > 0 ? discountAmount : 0,
          discountType: discountAmount > 0 ? (discountType === 'percentage' ? '%' : 'PKR') : 'PKR'
        };
        
        result = await editPayment(paymentId, paymentData, token);
      } else if (saleId) {
        // Use individual sale payment (updates specific sale and party balance)
        result = await receivePayment(
          saleId,
          amount,
          token,
          discountAmount > 0 ? discountAmount : undefined,
          discountAmount > 0 ? (discountType === 'percentage' ? '%' : 'PKR') : undefined,
          paymentType,
          date // Use only date
        );
      } else {
        // Use party payment (updates party balance only)
        result = await receivePartyPayment(
          selectedParty.name,
          amount,
          token,
          discountAmount > 0 ? discountAmount : undefined,
          discountAmount > 0 ? (discountType === 'percentage' ? '%' : 'PKR') : undefined,
          paymentType,
          date
        );
      }
      
      if (result && result.success) {
        if (onSave) onSave({ 
          partyName: selectedParty.name, 
          paymentType, 
          date, 
          receivedAmount: amount, 
          discount: discountAmount,
          discountType,
          image,
          saleId
        });
        onClose();
        
        // Show success message
        let message = isEditMode ? `Payment updated for ${selectedParty.name}!` : `Payment received for ${selectedParty.name}!`;
        if (discountAmount > 0) {
          message += ` (${discountType === 'percentage' ? discountAmount + '%' : 'PKR ' + discountAmount} discount)`;
        }
        
        setToast({ 
          message, 
          type: 'success' 
        });
      } else {
        setToast({ message: result?.message || 'Payment failed', type: 'error' });
      }
    } catch (err: any) {
      setToast({ message: err?.message || 'Payment failed', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
      <div style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.4)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: 32,
        overflow: 'auto',
      }}>
      <div style={{
        background: 'white',
        borderRadius: 18,
        boxShadow: '0 10px 40px rgba(0,0,0,0.18)',
        width: 900,
        maxWidth: '100%',
        maxHeight: '90vh',
        padding: 0,
        overflow: 'hidden',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '32px 40px 0 40px' }}>
          <div>
            <h2 style={{ fontSize: 26, fontWeight: 700, color: '#1e293b', letterSpacing: '-0.5px' }}>
              {isEditMode ? 'Edit Payment' : (saleId ? 'Receive Payment' : 'Receive Party Payment')}
            </h2>
            <p style={{ fontSize: 14, color: '#64748b', marginTop: 4 }}>
              {isEditMode ? 'Edit existing payment details' : (saleId ? 'Payment for specific sale' : 'Payment will be applied to party balance')}
            </p>
          </div>
          <button onClick={onClose} style={{ fontSize: 28, color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', lineHeight: 1 }}><AppIcon name="✕" className="w-5 h-5 inline-block align-[-4px]" /></button>
        </div>
        <div style={{ display: 'flex', gap: 48, flexWrap: 'wrap', padding: '32px 40px 0 40px', overflowY: 'auto', flex: 1 }}>
          {/* Left Side */}
          <div style={{ flex: 1, minWidth: 240 }}>
            {/* Party selection field with live suggestions */}
            <div className="mb-4" style={{ position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label className="block text-gray-700 font-medium">Party</label>
                {selectedParty && partyOpeningBalance !== 0 && (
                  <div style={{ 
                    fontSize: 14, 
                    fontWeight: 600, 
                    color: partyOpeningBalance >= 0 ? '#059669' : '#dc2626',
                    background: partyOpeningBalance >= 0 ? '#f0fdf4' : '#fef2f2',
                    padding: '4px 8px',
                    borderRadius: 6,
                    border: `1px solid ${partyOpeningBalance >= 0 ? '#bbf7d0' : '#fecaca'}`
                  }}>
                    Balance: PKR {partyOpeningBalance.toLocaleString()}
                  </div>
                )}
              </div>
              <input
                ref={partyInputRef}
                type="text"
                value={selectedParty ? selectedParty.name : partySearch}
                onChange={e => { 
                  setPartySearch(e.target.value); 
                  setShowPartyDropdown(true);
                  // Clear selected party when typing
                  if (selectedParty && e.target.value !== selectedParty.name) {
                    setSelectedParty(null);
                  }
                }}
                onFocus={() => setShowPartyDropdown(true)}
                onClick={() => setShowPartyDropdown(true)}
                onBlur={() => setTimeout(() => setShowPartyDropdown(false), 200)}
                placeholder="Search or select customer..."
                className="w-full px-4 py-3 border-2 border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500 transition-all"
                autoComplete="off"
                onKeyDown={e => {
                  if (!showPartyDropdown) return;
                  if (e.key === 'ArrowDown') {
                    setPartyDropdownIndex(i => Math.min(i + 1, filteredPartySuggestions.length - 1));
                  } else if (e.key === 'ArrowUp') {
                    setPartyDropdownIndex(i => Math.max(i - 1, 0));
                  } else if (e.key === 'Enter') {
                    if (filteredPartySuggestions[partyDropdownIndex]) {
                      const party = filteredPartySuggestions[partyDropdownIndex];
                      setSelectedParty(party);
                      setPartySearch(party.name);
                      setShowPartyDropdown(false);
                      fetchPartyBalance(party);
                    }
                  } else if (e.key === 'Escape') {
                    setShowPartyDropdown(false);
                  }
                }}
              />
            </div>
            {/* Render dropdown in portal for robust positioning */}
            {showPartyDropdown && ReactDOM.createPortal(
              <ul
                className="absolute z-[9999] bg-white rounded-xl shadow-lg border border-gray-100 py-1 max-h-60 overflow-auto animate-fadeinup"
                style={{
                  top: dropdownPos.top,
                  left: dropdownPos.left,
                  width: dropdownPos.width,
                  position: 'absolute',
                }}
                tabIndex={-1}
                role="listbox"
              >
                {filteredPartySuggestions.length > 0 ? (
                  filteredPartySuggestions.map((party, idx) => (
                    <li
                      key={party._id}
                      className={`px-4 py-2 cursor-pointer rounded-lg transition-all ${partyDropdownIndex === idx ? 'bg-blue-100 text-blue-700 font-semibold' : 'hover:bg-blue-50 text-gray-700'}`}
                      onMouseDown={e => {
                        e.preventDefault();
                        setSelectedParty(party);
                        setPartySearch(party.name);
                        setShowPartyDropdown(false);
                        fetchPartyBalance(party);
                      }}
                      role="option"
                      aria-selected={partyDropdownIndex === idx}
                      ref={el => {
                        if (partyDropdownIndex === idx && el) el.scrollIntoView({ block: 'nearest' });
                      }}
                    >
                      {party.name}
                    </li>
                  ))
                ) : (
                  <li className="px-4 py-2 text-gray-500 text-center">
                    {partySuggestions.length === 0 ? 'Loading parties...' : 'No parties found'}
                  </li>
                )}
              </ul>,
              document.body
            )}
            <div style={{ marginBottom: 22, position: 'relative' }}>
              <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Payment Type</label>
              <PaymentTypeDropdown value={paymentType} onChange={setPaymentType} bankAccounts={bankAccounts} />
            </div>
            <div style={{ marginBottom: 22 }}>
              <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Date</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ width: '100%', padding: 12, border: '1.5px solid #e2e8f0', borderRadius: 8, background: '#fff', color: '#334155', fontSize: 15, fontWeight: 500 }} />
            </div>
            <div style={{ marginBottom: 22 }}>
              <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Add Image (Proof/Receipt)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <label style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '10px 18px',
                  background: '#f1f5f9',
                  color: '#2563eb',
                  border: '1.5px solid #e2e8f0',
                  borderRadius: 8,
                  fontWeight: 600,
                  fontSize: 15,
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                }}>
                  <span style={{ fontSize: 18, marginRight: 8 }}><AppIcon name="📷" className="w-5 h-5 inline-block align-[-4px]" /></span> Choose Image
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    style={{ display: 'none' }}
                  />
                </label>
                {imageName && (
                  <span style={{ color: '#334155', fontSize: 14, fontWeight: 500, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{imageName}</span>
                )}
                {image && (
                  <button onClick={handleRemoveImage} style={{ marginLeft: 4, background: 'none', border: 'none', color: '#e11d48', fontSize: 20, cursor: 'pointer', lineHeight: 1 }} title="Remove image"><AppIcon name="✕" className="w-5 h-5 inline-block align-[-4px]" /></button>
                )}
              </div>
              {imagePreview && (
                <div style={{ marginTop: 12, position: 'relative', display: 'inline-block' }}>
                  <img src={imagePreview} alt="Proof" style={{ maxHeight: 90, borderRadius: 8, border: '1.5px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }} />
                </div>
              )}
            </div>
          </div>
          {/* Right Side */}
          <div style={{ flex: 1, minWidth: 240, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          </div>
        </div>
        <div style={{ padding: '0 40px 24px 40px', marginTop: 32 }}>
          <div style={{ display: 'flex', gap: 48, flexWrap: 'wrap' }}>
            {/* Left Side - Empty for spacing */}
            <div style={{ flex: 1, minWidth: 240 }}></div>
            {/* Right Side - Amount field */}
            <div style={{ flex: 1, minWidth: 240, marginTop: -48 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label style={{ fontSize: 15, fontWeight: 600, color: '#334155' }}>Received Amount</label>
                {showRemainingAmount && (
                  <span style={{ fontSize: 14, fontWeight: 600, color: '#059669' }}>Remaining: PKR {Math.max(0, (dueBalance || 0) - (parseFloat(receivedAmount) || 0))}</span>
                )}
              </div>
              <input type="number" value={receivedAmount} onChange={e => setReceivedAmount(e.target.value)} style={{ width: '100%', padding: 12, border: '1.5px solid #e2e8f0', borderRadius: 8, background: '#fff', color: '#334155', fontSize: 15, fontWeight: 500 }} placeholder="Enter amount received" />
              
              {/* Discount Field */}
              {showDiscount && (
                <div style={{ marginTop: 8 }}>
                  <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Discount</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input 
                      type="number" 
                      value={discount} 
                      onChange={e => setDiscount(e.target.value)} 
                      style={{ 
                        flex: 1, 
                        padding: 12, 
                        border: '1.5px solid #e2e8f0', 
                        borderRadius: 8, 
                        background: '#fff', 
                        color: '#334155', 
                        fontSize: 15, 
                        fontWeight: 500 
                      }} 
                      placeholder="Enter discount" 
                    />
                    <select 
                      value={discountType} 
                      onChange={e => setDiscountType(e.target.value as 'percentage' | 'pkr')}
                      style={{ 
                        padding: 12, 
                        border: '1.5px solid #e2e8f0', 
                        borderRadius: 8, 
                        background: '#fff', 
                        color: '#334155', 
                        fontSize: 15, 
                        fontWeight: 500,
                        minWidth: 80
                      }}
                    >
                      <option value="pkr">PKR</option>
                      <option value="percentage">%</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0 40px 32px 40px' }}>
          <button 
            onClick={onClose} 
            disabled={isLoading}
            style={{ 
              padding: '12px 24px', 
              border: '1.5px solid #e2e8f0', 
              borderRadius: 8, 
              background: isLoading ? '#f8fafc' : '#f1f5f9', 
              color: isLoading ? '#94a3b8' : '#334155', 
              marginRight: 14, 
              fontWeight: 600, 
              fontSize: 15, 
              cursor: isLoading ? 'not-allowed' : 'pointer', 
              transition: 'background 0.2s',
              opacity: isLoading ? 0.6 : 1
            }}
          >
            Cancel
          </button>
          <button 
            onClick={handleSave} 
            disabled={isLoading}
            style={{ 
              padding: '12px 32px', 
              borderRadius: 8, 
              background: isLoading ? '#94a3b8' : '#2563eb', 
              color: 'white', 
              fontWeight: 700, 
              border: 'none', 
              fontSize: 15, 
              cursor: isLoading ? 'not-allowed' : 'pointer', 
              transition: 'background 0.2s',
              opacity: isLoading ? 0.8 : 1,
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            {isLoading && (
              <div style={{
                width: 16,
                height: 16,
                border: '2px solid transparent',
                borderTop: '2px solid white',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite'
              }} />
            )}
            {isLoading ? 'Saving...' : (isEditMode ? 'Update Payment' : 'Save')}
          </button>
        </div>
      </div>
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
    </>
  );
};

export default PaymentInModal; 
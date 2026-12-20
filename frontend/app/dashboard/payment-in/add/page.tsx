"use client"

import React, { useState, useEffect } from 'react';
import AppIcon from '../../../components/AppIcon';
import ReactDOM from 'react-dom';
import { receivePayment } from '@/http/sales';
import Toast from '../../../components/Toast';
import { PaymentMethodDropdown } from '../../../components/PaymentMethodDropdown';
import { useBankAccounts } from '../../../hooks/useBankAccounts';

interface PaymentInModalProps {
  isOpen: boolean;
  onClose: () => void;
  partyName: string;
  total: number;
  dueBalance: number;
  saleId: string;
  onSave?: (data: any) => void;
}


const PaymentInModal: React.FC<PaymentInModalProps> = ({ isOpen, onClose, partyName, total, dueBalance, saleId, onSave }) => {
  // Bank accounts hook
  const { bankAccounts, refetch: refetchBankAccounts } = useBankAccounts();
  const [paymentMethodDropdownIndex, setPaymentMethodDropdownIndex] = useState(0);
  
  const [paymentType, setPaymentType] = useState('Cash');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receivedAmount, setReceivedAmount] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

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
    const amount = parseFloat(receivedAmount) || 0;
    try {
      const result = await receivePayment(saleId, amount);
      if (result && result.success) {
        if (onSave) onSave({ partyName, paymentType, date, total, dueBalance, receivedAmount: amount, image });
        onClose();
      } else {
        setToast({ message: result?.message || 'Failed to receive payment', type: 'error' });
      }
    } catch (err: any) {
      setToast({ message: err?.message || 'Failed to receive payment', type: 'error' });
    }
  };

  return (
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
          <h2 style={{ fontSize: 26, fontWeight: 700, color: '#1e293b', letterSpacing: '-0.5px' }}>Receive Payment</h2>
          <button onClick={onClose} style={{ fontSize: 28, color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', lineHeight: 1 }}><AppIcon name="✕" className="w-5 h-5 inline-block align-[-4px]" /></button>
        </div>
        <div style={{ display: 'flex', gap: 48, flexWrap: 'wrap', padding: '32px 40px 0 40px', overflowY: 'auto', flex: 1 }}>
          {/* Left Side */}
          <div style={{ flex: 1, minWidth: 240 }}>
            <div style={{ marginBottom: 22 }}>
              <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Party</label>
              <input type="text" value={partyName} readOnly style={{ width: '100%', padding: 12, border: '1.5px solid #e2e8f0', borderRadius: 8, background: '#f1f5f9', color: '#334155', fontSize: 15, fontWeight: 500 }} />
            </div>
            <div style={{ marginBottom: 22, position: 'relative' }}>
              <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Payment Type</label>
              <PaymentMethodDropdown
                value={paymentType}
                onChange={(val) => {
                  // Handle different payment method types
                  if (val === 'Cash' || val === 'Cheque') {
                    setPaymentType(val);
                  } else {
                    // Bank account selected - find the bank account ID
                    const bankAccount = bankAccounts.find(bank => bank.accountDisplayName === val);
                    if (bankAccount) {
                      setPaymentType(`bank_${bankAccount._id}`);
                    } else {
                      setPaymentType(val);
                    }
                  }
                }}
                bankAccounts={bankAccounts}
                className="w-full"
                dropdownIndex={paymentMethodDropdownIndex}
                setDropdownIndex={setPaymentMethodDropdownIndex}
                onBankAccountAdded={refetchBankAccounts}
              />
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
            <div style={{ background: '#f8fafc', borderRadius: 14, padding: 28, marginBottom: 22, border: '1.5px solid #e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.01)' }}>
              <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700, marginBottom: 6, letterSpacing: '0.5px' }}>Total</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: '#2563eb', marginBottom: 18 }}>PKR {total.toLocaleString()}</div>
              <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700, marginBottom: 6, letterSpacing: '0.5px' }}>Due Balance</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#ea580c' }}>PKR {dueBalance.toLocaleString()}</div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Received Amount</label>
              <input type="number" value={receivedAmount} onChange={e => setReceivedAmount(e.target.value)} style={{ width: '100%', padding: 12, border: '1.5px solid #e2e8f0', borderRadius: 8, background: '#fff', color: '#334155', fontSize: 15, fontWeight: 500 }} placeholder="Enter amount received" />
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '32px 40px', borderTop: '1.5px solid #e2e8f0', marginTop: 32 }}>
          <button onClick={onClose} style={{ padding: '12px 24px', border: '1.5px solid #e2e8f0', borderRadius: 8, background: '#f1f5f9', color: '#334155', marginRight: 14, fontWeight: 600, fontSize: 15, cursor: 'pointer', transition: 'background 0.2s' }}>Cancel</button>
          <button onClick={handleSave} style={{ padding: '12px 32px', borderRadius: 8, background: '#2563eb', color: 'white', fontWeight: 700, border: 'none', fontSize: 15, cursor: 'pointer', transition: 'background 0.2s' }}>Save</button>
        </div>
      </div>
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
};

const PaymentInAddPage = () => {
  const [open, setOpen] = useState(true);

  return (
    <PaymentInModal
      isOpen={open}
      onClose={() => setOpen(false)}
      partyName="Demo Party"
      total={1000}
      dueBalance={500}
      saleId="demo-sale-id"
      onSave={() => setOpen(false)}
    />
  );
};

export default PaymentInAddPage;
